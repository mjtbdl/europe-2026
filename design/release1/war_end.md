# Release 1: how wars end. The will to fight

Systems Designer (politics, diplomacy, war), 24 December 2026.
Carries out decisions 8, 9 and 13 of DECISIONS.md. It replaces BUG-27, BUG-39 and BUG-40 in politics_war.md, and today's war exhaustion. BUG-26 (men lost to hunger count) and BUG-28 (a friend's peace does not take our land) stay as written.
File and line are for the test copy with the other war fixes: /home/claude/team/release1/lab_war/game .

**How sure each rule is**
- **Tested**: built and run. The final rule is in /home/claude/team/release1/lab_will/game_b/will.js . lab_will/game is an earlier step and is kept only because two test pairs were run with it (part 11).
- **Not tested**: written from the code only. Marked in the text.
- The copy is a test, not finished code. Do not paste it without a review.

**The rule in one sentence.** The will is always the start value plus the lines below it. Nothing else changes it, so the player can add up the list himself. No line contains the date or the number of days.

---

# 1. The will to fight

One number from 0 to 100 for each country at war. One per country, not one per war. It is worked out new every 5 days from the state of the country. It is never carried on from the day before, so it goes up again when the state gets better.

**Will = start + land + capital + men lost + battles + economy + army cost + men to call up + gains + war aim**, never below 0 or above 100.

## 1.1 The start value. Tested
It is fixed on the day the country enters the war and stored with the war.

| Reason to fight | Points |
| --- | --- |
| It was attacked: "We defend our home" | 80 |
| It attacks with a reason for war | 60 |
| It attacks without a reason | 50 |
| It helps a friend and borders the enemy | 50 |
| It helps a friend far away | 35 |

Added to it:

| Thing | Points |
| --- | --- |
| Attacker, and half or more of the people in the claimed region are its own people | +10 |
| Democracy | +5 when attacked, −5 in every other case |
| Autocracy | −5 when attacked, +5 in every other case |
| Stability | (stability − 50) × 0.2, so −10 to +10 |
| Public opinion (today's war support) | (war support − 50) × 0.2, so −10 to +10 |
| Tired from an earlier war | −0.3 × what is left of the tiredness (part 1.4) |

The result stays between 20 and 95. Read it on the first check after the declaration, because the declaration itself changes public opinion.
**How to tell who is who.** `w.attacker` is the attacker. A country that joined through an alliance has a war without `w.attacker`, and its friend is in a war with the same enemy: it is a helper.
**Several wars.** The highest start value of its wars counts. A country that helps far away (35) and is then attacked at home (80) goes up to 80. When that war ends, it goes back.

## 1.2 What moves it. Tested

| Line the player reads | Points | Falls or rises when |
| --- | --- | --- |
| Land and people under the enemy | −50 × share lost (part 2) | land changes hands, both ways |
| The capital has fallen | −10 | the capital falls or is retaken |
| Men lost | −55 × men lost in this war ÷ (men of all brigades at the start + 0.5% of the people) | battles, hunger |
| Battles won / Battles lost | ±15 at most: 15 × tanh(0.35 × (theirs − ours)) | each side: 1 point for a brigade driven back, 3 for a brigade destroyed, divided by its brigades at the start (at least 4) |
| Our economy shrinks | −0.7 for each 1% of output below the start, at most −20 | sanctions, war damage, bankruptcy, growth |
| What the army costs | −5 for each 1% of a year's output spent on brigades, divided by (1 + half of the army's cost at the start in %) | upkeep of the brigades it really has |
| No men left to call up | −8 | the pool is smaller than one brigade |
| Enemy land in our hands | +25 × share of the enemy that we hold, at most +10 | land changes hands |
| We hold / They hold what the war is about | +8 / −8 | part 1.3 |

**Details for the programmer**
- *Economy.* Compare output with output at the start × (1 − share lost since the start). Without this, lost land counts twice.
- *War damage* (decision 2) lowers output, so it comes in through the economy line. It needs no line of its own. The list shows "of this war damage: −3" under it. War damage is not in my copy, so this part is **not tested**.
- *Army cost.* Every 5 days: add up `TYPES[t].upk` of its brigades × `e.upk`, as % of the output at the start, × 5 ÷ 365. Aid from abroad pays up to half of it. A country that is used to a big army feels it less: that is what the division does. Fewer brigades means less cost at once.
- *Losses* are never forgotten during the war. Battles won, land taken back and a better economy can make up for them.

**Why the army cost is not a clock.** It counts money, not days. Germany and France paid 4 to 43 points of it, depending on how many brigades they raised. But it is the only line that moves in a war where nobody meets, and it always moves down. That is what decision 13 asks for ("a quiet war ends because it still costs something").

## 1.3 What the war is about. Tested without a claimed region
- Attacker with a claim: 70% of the claimed hexes.
- Attacker without a claimed place: one fifth of the enemy (share as in part 2).
- Country that was attacked: its own land, whole.
- Helpers have no aim of their own.
It counts only while it is held. Lose it, and the line is gone.

## 1.4 After the war
`cs.exh` stays in the save and gets a clear meaning: tiredness = start − will, so 0 at the start of the war. All readers of today keep working: stability (society.js:82), war support (:86), the choice to start a war (world2.js:439, 461), others who attack a weak country (:210), blocs that strike (:188). In peace it fades as today (society.js:94: 5% and 0.5 a month).

---

# 2. Collapse (end a)

**What is measured. Tested.** Share lost = 70% × share of the people + 30% × share of the hexes, for land that is ours and held by any enemy at war with us. The hex of the home capital counts three times in the people part. All enemies count together.
I use the people of all hexes and not a list of cities. Cities lead by themselves because most people live there, and countries without a big city need no special rule.

**The line. Tested.** 50% + 0.3 × will. Will 100: 80%. Will 50: 65%. Will 0: 50%.

**Computer country.** Checked every 10 days. When the share lost is at or over the line, it gives up to everyone it fights at the same time. Each computer winner takes what it holds or whole districts, half and half. (Today's third choice, a friendly government, can stay: 35% if the winner is not a democracy and is the only enemy. It was not in my copy.) If we are one of the winners, we get today's window with free choice of terms.
**Brake for the defender.** Low will alone never makes a country collapse. With will 0 it still stands until half of it is gone.

**The player is never forced.** When we cross the line, a card comes: "We cannot go on". Buttons:
1. "Give up": every enemy keeps what it holds, truce of five years.
2. "Look at the terms": opens the peace window.
3. "Fight on": costs nothing by itself. The low will is the price. (Today: −10 stability. Remove it.)

The card comes again only when another 10% of the country is lost, not after two months.
Without a hex, without a brigade on land or at sea and without one in training there is one button: "The war is lost". Then the end screen of today (`Nation.end`). Not tested.

---

# 3. Worn out (end b), and deals between computer countries. Tested

Every 10 days each war between two computer countries is checked. There is one test for every deal, and "worn out" is a result of it, not a separate rule.

**A country signs when this sum is 0 or more** (all in % of the value of the land, `M.value`, as today):

| Part | Points |
| --- | --- |
| Land it gets from the other | + share of the other country |
| Its own land it gives away | −1.4 × share if the enemy holds it, −2.5 × if not |
| Its hopes: what it has if it fights on | −(land it holds in % − land it lost in %) − half of the battle part of the war score |
| Its will | + 1.2 × (20 − will): will 100 gives −96, will 50 −36, will 20 zero, will 0 +24. If neither side holds 3% of the other, 30 instead of 20: there is nothing on the map worth going on for |
| Its capital has fallen | +40 |
| It is the attacker, holds its war aim (1.3) and keeps at least 60% of the land it holds | +40, and battles won no longer count as hope |

**Two fixed answers before the sum**
1. A country that was attacked and gets or keeps all its land signs at once. Its reason to fight is gone. Not if it is clearly ahead (point 2).
2. **Clearly ahead** (war score 15 or more, and it holds 3% or more of the other): it signs only if it keeps at least 20% + 0.6 × will % of the land it holds. Will 0: a fifth. Will 50: half. Will 100: 80%. So a tired winner asks for less, never for nothing.

**Which deal.** The first one that both sign: (1) whole districts to the side that is ahead, (2) each keeps what it holds, (3) the side ahead keeps a part: claimed districts first, then those with its own people, then the nearest, one by one as long as the loser still signs, (4) the old borders.
Land that is given back or won back has no line of its own. It is already in the hopes. (I had it twice at first, and Serbia then fought on for 5% of Kosovo with a will of 13.)

**Both worn out.** Two countries with a will of 20 or less sign what lies on the map: the old borders if nobody holds anything, else each keeps its share. If nobody holds 3% of the other, 30 is enough.

**War without contact** (Serbia and Kosovo, Spain and Türkiye). The defender has lost nothing, so it signs the old borders any day. The attacker pays for its army, for sanctions and for lost output until its will is 30. Then it is over. Computer countries choose only neighbours as targets, so for them this happens mostly in wars between helpers. No quiet days are counted. Remove `w.q` and the 180 days.

**Remove these hidden clocks**
- politics.js:461: after 365 days a ceasefire by lottery, 8% a month.
- ai.js `peaceCheck`: 180 quiet days, and the rule "both over 85 exhaustion".
- sim.js `updateWar`: exhaustion rises by 0.1 every 5 days without any reason, and can never fall in a war.
- sim.js `peaceAcceptance` and peace.js `Peace.evaluate`: −25 in the first 30 days. The start value does this job.

---

# 4. Several enemies, several friends
- One will per country. All enemies together count for land, losses and battles.
- **In a war where it only helps**, a country counts with the start value of that war: will − (its highest start − the start of that war). So a country that defends its home with 80 and helps far away with 35 judges the far war with 45 points less, and leaves it first. Tested only in the formula, **not in a war with many countries**.
- **A helper leaves early** when it signs the old borders by the same test: at will 30 or less in that war if nobody holds anything, else 20. The enemy always agrees if the helper lost nothing. The friend is told: "Albania leaves the war. It helped for 412 days." Relations −20, as today.
- A friend who leaves changes no line of our will. What he held or guarded does, through the land.
- Peace with one enemy ends one war. The will is worked out again without it: losses in the wars so far stay until the last war is over.

# 5. Deals with the player. Tested with one war (Türkiye against Greece)
- `Peace.evaluate` uses the same test, from the side of the country that must agree. Extras are taken off the sum as today: friendly government 70, new regime 55, reparations 12 or 30, demilitarised strip 10, freed nation 8 + its share, allies' land.
- **Computer countries make offers.** Every 10 days a computer country at war with us looks for the first deal in the order of part 3 that it would sign itself. It sends a card if it is worn out (will 20 or less, or 30 when nothing is held), or holds its war aim, or has lost its capital. It sends a new card only when the terms are different or its will fell by another 10 points. (Today: every 60 days.) Not tested.
- When our own will is 20 or less too, the title is "Both sides are worn out". We may always refuse.
- In my test Greece refused to give up the 3% that Türkiye held (will 72 to 69), and signed the old borders at any time.

# 6. What low will does
The same for the player and for computer countries.

| Will | In the field | At home |
| --- | --- | --- |
| 40 to 100 | nothing | stability −0.25 × tiredness, as today |
| under 40 | strength of every brigade × (1 − 0.2 × (40 − will) ÷ 40): will 20 gives −10%, will 0 gives −20%. Tested | as above |
| 20 or less | computer countries attack only with odds 0.4 better than usual. The player's armies still follow orders. Tested | stability falls by another 0.5 for each point under 20, at most −10. Not tested |

# 7. Civil wars and rebels. Not tested
They keep their own ends in release 1: the rebels lose their last land, or the opposition takes the capital, or we offer autonomy. They do not count for the will, and `peace()` skips them (`w.civil`, `w.rebel`). One addition is wanted later: a will for both sides (government 75, rebels 70), so that a long civil war can end with a breakaway state.

---

# 8. What the player sees
**War page, own country**

> **Our will to fight: 62**
> We attack with a reason 58
> Battles won +9 · Enemy land in our hands +4
> Our economy shrinks −5 · What the army costs −3 · Men lost −1

- One line per reason, biggest first, whole numbers. Lines under 0.5 are hidden. The last shown line takes the rounding, so the list always adds up.
- A tap on the start value opens its parts: "Reason for war 60, democracy −5, stability +2, public opinion +1".
- Below: "We are asked to give up when 69% of the country is lost (now 4%)."

**Enemy's page and war row.** The same list with "their": "Germany's will to fight: 41. They give up when 62% of their country is lost (now 18%)." And one line on what they would do now: "They would sign: the old borders" or "They want to fight on".
**Messages.** When our will falls under 40: "Our will is low: brigades fight worse." Under 20: "Our people want peace." When the enemy falls under 20: "Germany is worn out. It may accept a deal." Each once per war, again only after the will was 10 points higher.
**At the end of every war** the Journal says why: "Armenia gives up after 82 days. Biggest reasons: land and capital −39, men lost −16, battles −11."

**Old words**

| Today | New |
| --- | --- |
| Exhaustion: you 40, them 55 (ui.js:183, ui2.js:102, ui4.js:172, ui.js:310) | Will to fight: we 62, they 41 |
| "their exhaustion make them give more" (ui4.js:94) | "A low will to fight makes them give more" |
| "the country is exhausted" (peace.js, card) | "The people have lost the will to fight" |
| War score | stays, and only says who is ahead |
| design_now.md, WAR-15, lines 231 to 250, and line 560 | new text from parts 1 to 3 |

# 9. Save and old saves. Not tested

| Field | Meaning | Old save |
| --- | --- | --- |
| `cs.will` | will at the last check | worked out on loading |
| `cs.w0` | at the start of the war time: day, men lost so far, men and number of brigades, output, share lost, army cost in %, money spent | made from today's state |
| `w.ra`, `w.rb` | reason, start value and its parts, for each side | worked out on loading, with one more part: "The war so far" −0.4 × today's exhaustion |
| `w.moved` | hexes that changed owner in the peace, for the Journal | none |

`cs.w0` is deleted when the last war of the country is over. Loading twice must not take the points off twice: do it only when `w.ra` is missing.
**New game.** Russia and Ukraine start with fixed values, "After four years of war": Russia 57, Ukraine 82. With land and aim this shows about 70 and 64 on the first day.

# 10. What the programmer has to touch
1. New file will.js after passage.js: scan, lines, start value, judge, part, peace. About 150 lines, most of it is in the copy.
2. sim.js: `eff` (strength), `updateWar` (keep the war score, drop the exhaustion), line 497 (exhaustion +0.05 per retreat: drop), `peaceAcceptance` (call the new test).
3. ai.js: `peaceCheck` replaced, `attackStep` threshold.
4. peace.js: `Peace.evaluate`, `Peace.offer`, `aiDemandSpec` (use the new order), `Mil2.capitulations` (collapse and card).
5. military2.js: `peaceAcceptance` for districts and friendly government, the old terms window.
6. politics.js:461 delete. core.js:159 and world.js:69 start values. nation.js:24 check of the save.
7. ui.js, ui2.js, ui4.js: war page, enemy's page, peace window. society.js:82: extra −0.5 under will 20.
Processor time: the scan runs every 5 days over all hexes, the deals every 10 days per war. Measure it (BUG-4). I could not: the machine was shared.


# 11. Tests

Real armies of the first day, both sides computer countries, limit five years (1,825 days), the player far away in Portugal. "Changed hands" counts hexes, checked every 10 days. Command: `GAME=/home/claude/team/release1/lab_will/game_b node pairs.js FRA,DEU 1 cb` (cb: with a reason, nocb: without).

| War | Seeds | Days: shortest, middle, longest | How it ended | Biggest causes |
| --- | --- | --- | --- | --- |
| France attacks Germany | 6 | 292, 522, 1342 | 4 old borders, 2 both worn out and land changed hands | Men lost, army cost, battles |
| Hungary attacks Romania | 6 | 332, 372, 432 | 6 old borders, Hungary's will 25 to 33 | Hungary: army cost and lost battles |
| Türkiye attacks Armenia | 6 | 62, 87, 202 | 6 collapses of Armenia, at 58% to 91% lost | Land with the capital, men lost |
| Russia attacks Estonia | 6 | 102, 117, 142 | 6 collapses of Estonia, at 51% to 91% lost | Men lost, land with the capital |
| Russia and Ukraine | 6 | 630, 820, 890 | 1 collapse of Ukraine, 1 deal, 4 times Ukraine worn out | Ukraine: men lost in all six |
| Serbia attacks Kosovo, almost no contact | 3 | 472, 692, 782 | 3 old borders | Serbia: army cost |
| Spain attacks Türkiye, no contact | 3 | 502, 532, 552 | 3 old borders | Spain: army cost |
| Poland attacks Romania, no common border | 3 | 162, 162, 172 | 3 old borders | Poland: economy (sanctions) |

Armenia and Estonia were run with the step before the last (lab_will/game). The last changes concern only deals, and these wars end by collapse. I checked one seed of Armenia with the final rule: the same 62 days.

**Is there a hidden clock?**
- Between wars: no. The middle lengths go from 87 to 820 days, and France and Germany alone go from under a year to almost four years, with different ends.
- Inside one pair: where nothing happens at the front, the seeds come out close to each other (Hungary 332 to 432, Spain 502 to 552, Poland 162 to 172). Then only the costs move, and they are the same each time. This does not pass the strict test "the lengths must differ widely". I left it, because the cause is a front that does not move, not the rule. Different countries still get different lengths.
- In the two longest wars of France and Germany the army cost was the biggest line (32 to 43 points). The reason: computer countries at war never stop recruiting (France 23 to 118 brigades). See part 12.

**Ukraine war.** All six ended on day 630 to 890. Before, with the other war fixes, it ended on day 528 and 681 (politics_war.md, part I). Four of six ended when Ukraine was worn out and signed away what Russia held or whole districts (453 to 809 hexes), one deal left Russia a part (359 hexes), one was a collapse. In no run did Ukraine win its land back, and Russia still had a will of 50 to 67 at the end. Russia goes from 178 to about 260 brigades.

**Do offensives stay fluid? (decision 9)**
Türkiye as the player, 32 brigades in one army, hexes held:

| Offensive | Without the will rule | With it | With it and roads after 14 and 40 days |
| --- | --- | --- | --- |
| Bulgaria, 6 months, two seeds | 132, 146 | 139, 140 | 126, 143 |
| Georgia, 6 months, two seeds | 47, 43 | 47, 43 | 47, 42 |
| Greece, 8 months, seeds 2026, 7, 991 | 16, 17, 76 | 16, 17, 82 | 16, 17, 100 |

- The will rule does not slow the offensive.
- **Roads after 14 and 40 days do not repair Greece.** They helped in one seed of four (seed 11: 12 hexes each time). The army does not stop for supply there. The front near Komotini is three hexes wide, in hills, with four to six dug-in Greek brigades on each hex, and the odds stay at 0.93 to 0.96 while the army wants 1.0. Half of the army finds no place at the front. I also tried attacks on the side and lower odds when an army is stuck: no gain.
- My advice: take 14 and 40 days, it costs nothing. For Greece the way is around: landings, more artillery, or a wider front through Bulgaria. The army row should say so: "Stuck at Komotini: odds 0.94, needs 1.0", and not "waiting for supply".

**World run**, 3 years, seed 7, player passive: no crash. Four wars. The Ukraine war ended on day 859. Serbia, Kosovo and Albania were still at war on day 1,090 after 713 days, Azerbaijan and Armenia after 316 days. This was before the rule "30 when nothing is held".

**How a tester proves it**
1. For ten random moments and countries: the lines add up to the will, within 1 point.
2. Freeze a war: no fighting, no upkeep, output fixed. The will is the same after 1,000 days.
3. Take the capital and give it back: the will returns to within 1 point, apart from men lost and battles.
4. Line: a country with will 60 stands at 67% lost and gives up at 69%.
5. The pairs of the table, 6 seeds each. Not more than half of the wars of one pair of equals with an open front may end within 10% of the same length.
6. The player with 0 hexes at home and one brigade left: no end screen, the card has three buttons.
7. Save, load, load again: the same will.

# 12. Not sure
- **Recruiting without end.** Computer countries at war train brigades as long as they have men. This makes the army cost the main cause of very long wars. It belongs to the values job (SYS-10). If recruiting is limited, the cost line falls and long wars become longer: run the table again.
- **Ukraine** loses land in every run. If the CEO wants a more open end, change the two start values or the strength of the armies, not the rule.
- Not tested: helpers in big alliances, civil wars, the cards for the player, stability under will 20, war damage, loading an old save, a claimed region as war aim.
- The numbers 55 (men lost), 5 (army cost) and 1.2 (will in deals) move the lengths most. All are in one table at the top of will.js, so the balance check can turn them.
