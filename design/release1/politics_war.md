# Release 1: rules for war, diplomacy and politics

Systems Designer (politics, diplomacy, war), 24 December 2026.
Covers BUG-9, 10, 14, 15, 16, 19, 25 to 46 and 48. File and line are for /home/claude/game .

**How sure each rule is**
- **Tested**: I built it in the copy and ran it. Copy: /home/claude/team/release1/lab_war/game . Scripts: lab_war/*.js . Switches: `LABF=none` is the old game, `LABF=-name` turns one fix off. With `LABF=none` the Greek offensive gave the same numbers as the review.
- **Not tested**: written from the code only. The tester's check must be run after building.
- The copy is a test, not finished code. Do not paste it without a review.

**New fields in the save.** All are optional. A save without them must load.

| Field | Meaning | Old save |
| --- | --- | --- |
| `G.tk[hex]` | day the hex last changed holder | every hex whose holder is not its owner: today minus 30 |
| `G.sto[hex]`, `G.stoD[country]` | days of stores left in a surrounded city, last day counted | empty: stores are full |
| `w.q` | last day of fighting in a war | today |
| `G.timed` | losses that end on a date | empty |
| `G.dip.once` | pairs of countries that had the bloc bonus | all pairs that share a bloc today |
| `G.secret` | parties helped in secret | empty |
| `cs.owe` | men taken back by a softer law | 0 |
| `G.r1` | marks that the changes on loading were done once | missing: do them once |

---

# A. Supply (BUG-25, 26, 30, 31)

One cause: supply is only counted after a brigade has already left it.

## BUG-25 An army on the offensive starves. Tested
**Rule.** An army under orders (ours and every computer country's) enters or attacks an enemy hex only if that hex would be in supply once taken. Taken land gets better roads with time, so supply catches up and the army goes on. A brigade that is out of supply goes back by itself.

**Numbers**
1. Would be in supply: lowest supply distance among the neighbours of the hex, plus the cost of the hex, is at most the supply range (40 plus research and plans). An enemy city is allowed when a neighbour of it that we hold is in supply, because a taken city is a source.
2. Cost of a taken hex = terrain cost × 4 for the first 20 days, × 2 from day 20, × 1 from day 60 (minimum 1). Today it is × 4 for ever. The rule "about 10 hexes through newly taken plains" stays true.
3. Brigades are sent only to front hexes that are in supply now. If there are none, they stay.
4. Going back: a brigade out of supply with reserves of 5 or less of 10, not in battle, marches to the nearest supplied hex with room, at most 14 steps, not through enemy brigades. New try after 6 days.
5. Brigades with a direct order from the player are never stopped and never pulled back. Only the message of today warns.

**Code.** ai.js `playerArmies`, `tick`, `attackStep`, `assignToFront` (front list); core.js `computeSupply` (cost), new `wouldSupply`; sim.js `flipHex` (date).

**The player sees.** Army row: "Waiting for supply near Xanthi". One message per army in 30 days: "1st Army waits for supply near Xanthi. The road there improves in about 12 days." The days are counted to day 20 or 60 of the limiting hex. Condition: 5 days without a new attack or march, and at least one target refused only by point 1. Brigade state: "Going back to supply".

**Old save.** Brigades already cut off go back if there is a way.

**Check.** `node s2c.js GRC 8`: 0 men lost to hunger, 43 of 43 brigades left. Same for GEO, BGR and seeds 7 and 991.

| Offensive | Before: brigades, men lost to hunger, hexes held | After |
| --- | --- | --- |
| Greece, seed 2026, 8 months | 43 to 19, 87,400, 61 | 43 to 43, 0, 17 |
| Greece, seed 7 | 43, 0, 16 | 43, 0, 17 |
| Greece, seed 991 | 43, 0, 18 | 43, 0, 79 |
| Georgia, 20 brigades, 6 months | 43 to 41, 31,930, 30 | 43, 0, 33 |
| Bulgaria, 6 months | 43, 3,165, 133 | 43, 0, 126 |

**Balance.** Without point 2 the armies stood still (Georgia 8 hexes instead of 30), so point 2 is needed. In Greece the army now stops in the mountains of Thrace for long times.

## BUG-26 Men lost to hunger are not counted. Tested
**Rule.** Hunger counts like battle losses: in losses, exhaustion, war score and brigades destroyed.
**Numbers.** 1% of a full brigade a day from day 15 of being cut off (as today) is added to `cs.cas` and `warLoss`. The enemy that gets the credit: the holder of the hex if at war with us, else the enemy that holds most neighbour hexes, else the first enemy. A brigade that dies this way counts as destroyed (kA or kB +1, rout +3).
**Code.** sim.js `tickDay`, line `if (u.out > 14)`.
**The player sees.** War page: "Brigades destroyed: ours 3 (2 by hunger)". Message: "Infantry brigade starved near Thessaloniki".
**Old save.** Counts from now on.
**Check.** Cut off 6 infantry brigades in open land (`node s3.js open`): losses on day 130 are about 23,000 (measured 23,040), before 0.

## BUG-30 A captured port gives no supply. Tested (supply), not tested (warning)
**Rule.** A captured port is a source of supply as long as we also hold a port of our own. Before a landing the game says if the brigades will be supplied.
**Numbers.** Supply source: port flag, held by us, and (owned by us, or we hold at least one port that we own). Warning when the landing hex is no city and no port, and no city or port is in the same hex or next to it.
**Code.** core.js `computeSupply`; ui.js 494 `sailTo`.
**The player sees.** Before sailing, a question: "6 brigades to Rhodes, 500 km, 3 days, $95 m. No port or city there. They have reserves for 14 days. Nearest port: Rodos, 40 km." Buttons: Sail, Cancel. (Use the lowest reserve of the chosen brigades: 14, 9 or 7.)
**Old save.** Works at once. Cut-off brigades on such ports are in supply the next day.
**Check.** `node s4b.js`: six brigades on Rodos have supply 10 and 19,500 men on day 63 (before: 0 and 12,790).

## BUG-31 A surrounded city supplies itself for ever. Tested
**Rule.** A surrounded area lives on its stores. When they are empty, its cities give no supply, and the brigades there live on their own reserves, then weaken.
**Numbers**
- Surrounded = a connected area of land held by us (land of host countries counts as ours) with fewer than 30 hexes, without a port, that touches only land of countries at war with us. A neutral or friendly neighbour, or land outside the map, lets goods through. 30 hexes or more feed themselves.
- Stores: 60 days, 90 days for the seat of government and cities of 500,000 people or more. Each city hex counts its own. When the area is linked again, 2 days come back per day.
- After that the known rules: 14 days of reserves (infantry), half strength, from two weeks later 1% of the men a day.
- The capital follows the same rule. So does a city that we take deep inside enemy land.
**Code.** core.js `computeSupply`, new `pocketStores`. The search stops at 30 hexes, so it is cheap.
**The player sees.** City card and Supply map: "Surrounded: stores for 41 days". Messages when a city is surrounded, and when 10 days are left, for our cities and for those we surround.
**Old save.** Surrounded cities start with full stores.
**Check.** `K=26 node s3.js city hold BGR` (Sofia, 6 brigades, never attacked): full supply until day 90, cut off day 107, 16,800 of 24,000 men on day 150, 2,400 on day 210. Then the city is empty and falls. A city under 500,000 people is 30 days faster.
**Balance.** Port cities still never run out, because sea blockades are not planned (WAR-28). The country page says so: "Supplied by sea".

---

# B. Long wars (BUG-27, 28, 39, 40)

## BUG-27 A country with two enemies gives up later. Tested
**Rule.** Exhaustion and giving up count all land lost to all enemies together. A country that gives up does so to everyone it fights.
**Numbers**
- Every 5 days, once per country (not once per war): target = 50 × losses / max(20,000, 1% of the people), plus 80 × share of all its land held by enemies (`lostShare`).
- A computer country gives up when its capital has fallen and it lost 50% of its land, or 30% with exhaustion of 55, or 97%. The 50% rule exists today, but only for one enemy and only between computer countries. Now it also holds when we are the enemy. For the player only the last two apply.
- Tested every 10 days (today: once a month).
**Code.** sim.js `updateWar`; ai.js `peaceCheck` (remove its own 50% rule and call `Mil2.capitulations`); peace.js `Mil2.capitulations`. Document, WAR-15: add the 50% rule.
**The player sees.** War page: "Armenia gives up when the capital falls and half of its land is lost (now 38%)".
**Old save.** Works at once. A war that is already decided can end within 10 days.
**Check.** `node s5c.js one` and `two`: both end on day 10 (before: 10 and 758).

## BUG-28 A friend's peace takes our land. Tested
**Rule.** A peace changes only hexes held by the two countries that sign it. Hexes held by a third country stay with their holder and owner until that war ends.
**Numbers.** A district still counts as won when the winner holds half or more of all its hexes.
**Code.** military2.js `peaceMap` (districts) and peace.js `Peace.build` (the line `v === 1`): take a hex only when its holder is x or y.
**The player sees.** "Azerbaijan makes peace with Armenia. 6 hexes that we hold in Kapan stay with us. Our war goes on." The peace preview does not stripe hexes of an ally.
**Old save.** Nothing changes for peaces already made.
**Check.** `node s5b.js`: our 6 hexes stay with Türkiye (before: Azerbaijan).

## BUG-39 Wars without fighting go on for years. Tested between computer countries, not tested for the player
**Rule.** When nobody has fought for six months, the war ends.
**Numbers.** Fighting = a battle or a hex that changes hands between the two (`w.q`). After 180 quiet days, each 10 days 30% chance of peace between computer countries. Terms: old borders if both hold less than 2% of the other, else each keeps what it holds. Civil wars and rebels are excluded.
If we are in the war: after 180 quiet days they offer the same terms on a card, and again every 180 days. If we ask for old borders after 180 quiet days, add 30 to what they would give (`Peace.evaluate`).
**Code.** ai.js `peaceCheck`; sim.js `resolveBattles`, `flipHex`.
**The player sees.** Card: "Nobody has fought for six months. Spain offers peace: the old borders." Journal line for others: "Serbia and Kosovo end a quiet war".
**Old save.** The 180 days start on loading.
**Check.** 3 years, seeds 7 and 991: Serbia-Kosovo and Albania-Serbia end after 192 to 244 days (before: still going at the end).

## BUG-40 "Fight on" without land and brigades. Not tested
**Rule.** A state without land and without brigades is over.
**Numbers.** No hex held, no brigade on land or at sea, none in training: the card has one button. No land but brigades left: "Fight on" once, then after 60 days the card has one button.
**Code.** peace.js `Mil2.capitulations`, the `L === P` part. The end itself works today (`Nation.end`).
**The player sees.** "Our state has lost its land and its army." Button: "The war is lost". Then the known screen: lead another country or start again.
**Old save.** Works with the next check.
**Check.** rules_tester/last.js (Estonia, 0 hexes, 0 brigades): the end screen comes within 10 days (before: 730 days and 12 cards).

---

# C. Battles and marching (BUG-15, 32, 33, 34, 35)

## BUG-15 Equal enemies stop a takeover. Built, effect small
**Rule.** The rule in the document stays: enemy brigades next to the hex double the time, and stop us only if they are more than ours.
**Code.** sim.js:172, `ours > foes` becomes `ours >= foes`.
**The player sees.** Hex card: "Taking the hex: 8 days, slowed by 1 enemy brigade".
**Old save.** Works at once. **Check.** 1 against 1: a plains hex takes 8 days. 1 against 2: stopped.
**Balance.** Turning it off changed nothing in the Ukraine war, because the AI seldom walks into guarded empty hexes. It matters for the player's own orders.

## BUG-32 More than six brigades in a hex. Mostly tested
**Rule.** Six brigades of one country at most. Only a beaten brigade with no other way may be the seventh.
**Numbers and code**
- March: update the index on each step (sim.js `moveUnit`).
- Training: when the place is full, the nearest own hex with room, up to 12 hexes away (sim.js `spawnHex`, remove `STACK * 2`).
- Landing: free places = 6, minus our brigades there, minus those on the way. The rest land on the nearest coast hex with room within 2 hexes, or stay in port. Text: "6 sail, 3 stay: the hex is full".
- Retreat: first a neighbour with room, else the least full one.
**Old save.** Full hexes stay until brigades move. Nobody is deleted.
**Check.** Nine ordered into one hex: 6 inside (before 9). In 3-year worlds the number of overfull hexes fell from 2.5 and 3.0 per check to 1.0. I did not find the source of the last one. The tester should print it.

## BUG-33 The order to leave a battle is ignored. Tested, except the price
**Rule.** A brigade may leave a battle toward an own or friendly hex. It pays for it.
**Numbers.** It leaves with its next step. Price, always when it leaves a battle: 2.4% of its men (5% if tanks or mechanised brigades attack), 16% of full organisation, digging in lost. This is double the price for walking away. The copy skipped the price in my test, because the code asks if the step leads away from every enemy. When leaving a battle, do not ask that.
**Code.** sim.js movement, `if (isEngagedDefender(u)) continue;`. The AI gets the same right.
**The player sees.** "Pulling out of the battle at Kars: about 100 men lost, ready again in 5 days." If all neighbours are full or enemy: "No way out: all sides are held".
**Old save.** Works at once. **Check.** `node s7.js`: out of the hex on day 2 (before day 7, broken).
WAR-32 (reserve and retreat for armies) stays in a later release.

## BUG-34 Tanks are no faster on plains. Tested
**Rule.** The rest of a day's march is kept for the next hex.
**Numbers.** After a step: rest = (progress − 1) × cost of the hex just entered, at most 1.5. Next progress = rest / cost of the next hex. At most 3 steps a day. The rest is lost when an enemy brigade is next to the brigade. Result on plains: infantry 1 hex a day, armour and mechanised 1.8.
**Code.** sim.js movement, `u.prog = 0`.
**The player sees.** The arrival day in the preview is right.
**Old save.** Works at once.
**Check.** 4 forest hexes: infantry 7 days (before 8), special forces 5 (8). 4 mountain hexes: infantry 10 (12), armour 6 (8). My copy had no straight line of ten plains hexes, so the tester should check ten plains hexes: infantry 10 days, armour 6.
**Balance.** Reserves arrive sooner for both sides.

## BUG-35 Beaten brigades are destroyed less often than the rules say. Text changed
**Choice: the text changes, the chance stays.** The document says that a brigade beaten twice in four days is destroyed, always. I tested harder rules, France against Germany, 60 brigades each, 18 months, three seeds:

| Rule | One side nearly gone (under 20 brigades) | Brigades destroyed, both sides |
| --- | --- | --- |
| Today's chances, old game | 1 of 3 | 81, 87, 80 |
| Today's chances, new marching and supply | 0 of 3 | 93, 87, 74 |
| Higher chances (50% at even odds) | 3 of 3 | 100, 115, 116 |

The higher chances would decide every even war in 18 months, so the document's rule is too hard.
**New text (WAR-4).** "A brigade that is beaten again within four days is often destroyed: 15% at even odds, 50% at two to one, up to 85%. Tanks and mechanised brigades can catch it. It then loses many more men, and is destroyed when less than 45% are left."
**The player sees.** Brigade card while regrouping: "If beaten again now: 33% destroyed".
**Old save.** No change. **Check.** 400 tries at odds 1, 1.5 and 2.5: 15%, 33% and 68%, each within 5 points.

---

# D. Sea (BUG-16, 29, 38)

## BUG-29 Ships cross land. Route tested outside the screen
**Rule.** Ships sail only over sea hexes. The Black Sea and the Aegean are joined by the straits. The Caspian Sea has no way out.
**Numbers.** Shortest way over sea hexes (`M.ctype` 0) from the port to the landing hex, 20 km a hex. One extra link between the sea hex nearest Istanbul on the Black Sea and the one nearest Çanakkale on the Aegean: 277 km. Limit 1,500 km along this route. Days = route / 400, rounded up, plus 1.
**Code.** ui.js 494 `sailTo`, new `seaRoute` (below 3 ms a search). passage.js:92 uses straight distance for its advice: use the same route.
**The player sees.** The route as a line on the sea. If there is none: "No way by sea" or "Too far: 1,860 km by sea, limit 1,500 km".
**Old save.** Brigades at sea finish their trip.
**Check.** Rize to Makhachkala: no way. Rize to Batumi 120 km. Izmir to Rhodes 500 km (straight 240). Trabzon to Odesa 1,080 km. Trabzon to Izmir: too far now (straight 1,113 km, allowed before).
Closed straits do not stop ships yet (WAR-31, later).

## BUG-16 Sea transport is free. Not tested
**Rule.** It costs money by distance, as the document says.
**Numbers.** Per brigade: yearly upkeep of that brigade (`G.ec[c].upk × TYPES[t].upk`) × 1% for each 100 km of route, at least 2%. Added to the debt when it sails. Türkiye, 6 infantry brigades, 900 km: about $170 m.
**Code.** ui.js `sailTo`. **The player sees.** The price in the question before sailing, and "Debt +$170 m" after.
**Old save.** Trips under way are free. **Check.** Debt rises by exactly the shown price.
BUG-1 (Sea lift) needs a rule here if the economy designer keeps it: propose "half the price".

## BUG-38 Computer countries never use ships. Too big for a fix
Landings need a plan, a port, protection of the beach and supply by sea for the AI. That is a new system.
**Release 1 does instead**
1. BUG-39 ends wars in which nobody can reach the other.
2. The war dialog says it: "They cannot reach us by land. Computer countries do not use ships yet."
**Later release.** AI landings together with WAR-29 and WAR-30.

---

# E. Computer countries (BUG-14, 45)

## BUG-14 Computer countries see through fog. Not tested
**What I found.** In battle the AI looks only at hexes next to its own land and brigades, and fog never hides those. The one real cheat is `Pol.power`: it knows men, organisation and equipment of every army.
**Rule.** A computer country judges a foreign army by what the player could see too: the number of brigades. It knows more only with intelligence.
**Numbers.** Estimated strength = brigades × 8. Exact strength when it is allied with that country, or its spies' "Gather intelligence" worked there in the last 120 days (store it for computer countries too).
**Code.** politics.js `power`; new `Pol.seenPower(by, t)`, used in world2.js `aiWarDecision`, `strike`, `jackals` and passage.js `accept`.
**The player sees.** Nothing directly. The guide can say: "They know as much about you as you about them."
**Old save.** Works at once. **Check.** Halve the men of an army without intelligence: the war decision score does not change.

## BUG-45 Computer countries do not prepare. Tested
**Rule.** A computer country that plans a war moves and trains brigades first, on the map, where you can see it. It attacks only when they stand ready, and it goes home when the reason is gone.
**Numbers**
1. Plan: 40 to 90 days, as today. The plan takes the one place for a new AI war (`lastAIWar`), so a second plan cannot start beside it.
2. Every 3 days it sends brigades to its border hexes next to the target. How many: twice the target's brigades plus half of its helpers' brigades, plus 2. At most 60% of its own, and 4 per border hex. The nearest go first. Bases abroad stay.
3. It trains brigades while it prepares (`AI.recruit`, same money and manpower as in war).
4. From day 10 a computer target answers: half of its brigades go to that border.
5. It attacks when the time is over and 60% of the sent brigades are in place. The choice is checked every 10 days, not by monthly luck.
6. It cancels when the target is no longer worth it in two checks in a row (relations, alliance, truce, pact, strength), or 90 days after the planned day. The brigades walk back to where they stood.
7. No plan against a country whose army and helpers are more than twice as strong. This also stops Belarus from attacking Ukraine with 5 brigades.
8. Hot disputes (heat 75, "mobilise troops"): both computer sides send 30% of their brigades to that border until heat falls below 60.
9. In peace a computer country replaces lost brigades up to its number on the first day, one at a time, if its deficit is under 3% of GDP.
**Code.** ai.js new `AI.prepare`, `AI.mass`; world2.js `aiWarDecision`, `flashTick`.
**The player sees.** The brigades themselves at the border. Message: "Greece moves brigades to our border". Country page: "14 of 23 brigades at our border". Journal and message when they leave: "Greece sends its troops home".
**Old save.** Old plans get today as start. Plans older than 180 days are dropped.
**Check.** `node world3.js 7` and `991`, 3 years:

| World | Before | After |
| --- | --- | --- |
| Brigades at the border when war starts | Serbia 0 of 3, Azerbaijan 1 of 8 | Serbia 3 of 5 and 2 of 3, Azerbaijan 7 of 13, Russia 22 |
| Warning to war | 91 to 669 days (3-year runs), mean 321 (AI review) | 60 to 91 days |
| Wars by choice of computer countries, 3 years | 3 and 3 | 2 and 3 |

**Balance.** The number of wars stays, but Russia attacked Estonia on day 833 and 1,077. In the 5-year worlds of the AI review it was day 1,412 and 1,716.
Points 5 (every 10 days), 6 (walking back) and 9 were not in the copy.

---

# F. Tricks (BUG-19, 37, 43)

## BUG-19 Funding a party that already governs. Not tested
**Rule.** A government is friendly only if our help brought its party to power: the party did not lead before the vote, and leads after it.
**Numbers.** If the party already led and wins again: relations +5, no friendly government.
**Code.** politics2.js:189, add `&& changed`. This covers ambitions too, because they count friendly governments.
**The player sees.** The Fund button of a governing party says: "They already govern. Relations +5 if they win again." The rest of the ladder comes with DIP-14.
**Old save.** Friendly governments that exist stay until their party loses power. Nothing is taken away.
**Check.** Fund New Democracy in Greece until the vote: 0 of 5 friendly (before 5 of 5).
**Text.** Two texts promise that friends side with us in wars. Real rule today: they help when we are attacked. Change ui2.js (Politics tab) and `PEACE.puppet` to "helps us when we are attacked". Help in our own wars comes with DIP-12 and DIP-14.

## BUG-37 Free soldiers from the conscription law. Not tested
**Rule.** A softer law sends men home, and a stricter one calls the same men again. Nobody is counted twice.
**Numbers.** Change = (new share − old share) × people × (1 + research). Down: take it from the pool, and what the pool cannot pay is written in `cs.owe`. Up: first pay `cs.owe`, only the rest joins the pool. `cs.owe` falls by 5% a year, because young people come of age.
**Code.** society.js `setLaw`.
**The player sees.** In the law list: "+863,000 men" or "−865,000 men, 12,000 now, the rest from later call-ups".
**Old save.** Owe is 0. Men already gained stay.
**Check.** Türkiye, pool 0: down, up, down, up gives 0 new men, plus normal refill (before 865,000 each time).

## BUG-43 Bloc after bloc raises relations. Not tested
**Rule.** Joining the same bloc brings relations once per pair of countries in five years. A country leads at most one pact and one union.
**Numbers.** The +15 of an invitation (+10 and +5) and the +5 of joining are paid only if `G.dip.once[pair]` is older than 1,825 days.
**Code.** politics.js `propose`; ops.js `askJoin`; ui2.js `newBloc`.
**The player sees.** "Relations +15" or "No new relations: you were partners before 2031".
**Old save.** Pairs in a common bloc today count as paid today. **Check.** Three blocs, the same guest: 20, 35, 35, 35 (before 20, 35, 50, 65).

---

# G. Diplomacy (BUG-41, 42, 44, 46)

## BUG-41 Diplomats bring half. Tested
**Rule.** The promise becomes true: +2 a month for six months, +12 in all. After that half of it fades and +6 stay for good.
**Code.** politics.js `monthly`: no drift for a pair while diplomats work there.
**The player sees.** "Germany 13, expected 25 on 24 June". Text: "+2 a month for six months. Half of it stays."
**Old save.** Works from the next month.
**Check.** Germany 13, 15, 17, 19, 21, 23, 25 (before 13 to 20). Six months later 19.

## BUG-42 The "Why?" list does not add up. Tested (numbers), not tested (list)
**Rule.** A tie holds relations up or down as long as it lasts, and stops when it ends. The list shows only parts that count, and they add up to the number.
**Numbers.** Relations drift toward: history + ties. Ties: trade deal +8, alliance or common pact +10, aid +8, guarantee +10, sanctions −15 (each once per pair). Drift speed as today. The changes at once stay as they are.
List: "History" (`base`), one line for each tie, "Recent actions, fading" (the rest, with the last three named), sum. Below, without numbers: grudges, dispute heat, same people, public opinion, claims: "These also shape how they act".
**Code.** politics.js `monthly` (drift); world2.js `relReasons`; names of recent actions: an extra text in `Pol.addRel`, kept only for pairs with the player.
**Old save and new game.** For every tie that exists, take its value off `base` once. No number on screen jumps.
**Check.** Aid to Georgia: 30, 38, and still 38 after 24 months (before 30 after 12 months). Trade deal: 43 at once, 38 after 6 months and later (before 30). For ten random countries the list adds up exactly.
**Balance.** Friends are easier to keep: trade, aid and a guarantee hold +26. Alliances still need 70, or 50 with a common enemy.

## BUG-44 Sanctions hardly hurt. Tested
**Rule.** Sanctions cost output at once, more so from neighbours, and they end trade between the two.
**Numbers.** Weight = sum over sanctioning countries of share of Europe's output × 1.5, or × 4 for land neighbours. Most 0.8, as today. New: output −10% × weight at once. As today: growth −3 points × weight, raw materials −40% × weight, trade balance −60% × weight.
When sanctions start: the trade deal between the two ends, and new investment stops. Both sides lose the deal.
**Code.** politics.js `sanctionWeight`; econ.js, line `let gdp = hexGdp`; ops.js `resolve` 'sanc', and the same end of deals in `Pol.declare`, `retort`, `regimes.js` and `world2.js`, best through one function `addSanction(a, b)`.
**The player sees.** "Sanctions on Greece in force. Their output −2%, growth −0.6 points a year. Our trade deal ends." When we are hit: "Germany and 11 others put sanctions on us. Our output −9%" (one message a day).
**Old save.** Once on loading: `e.cal` is divided by (1 − 0.1 × weight), so no output jumps. Deals between countries with sanctions end, with one Journal line.
**Check.**

| Case | Before: after 1 month, 24 months | After |
| --- | --- | --- |
| Türkiye against Greece | −0.1%, −0.5% | −2.3%, −3.3% |
| 16 countries against Türkiye | −1.3%, −5.4% | −9.4%, −12.8% |

**Balance.** A war without a reason brings about 16 sanctions, so it now costs about 9% of output in the first month. See decision 2.

## BUG-46 Secret help never brings a friendly government. Not tested
**Rule.** The text becomes true: secret help counts like open funding at the next vote.
**Numbers.** A successful "Influence an election" stores the party in `G.secret` until the next vote, at most 365 days. If the party did not lead before and leads after, the government is friendly. If agents were caught, it does not count.
**Code.** politics.js `spyResolve` 'vote'; politics2.js election hook.
**The player sees.** On their Politics tab: "Helped in secret until the vote in May 2027". After the vote always a message, also when it failed: "PASOK got 19% and did not win. Our help ends."
**Old save.** Help given before does not count. **Check.** Set the party 2 points behind, help in secret with success forced: friendly after the vote.

---

# H. Politics (BUG-9, 10, 48) and reservists (BUG-36)

## BUG-9 Great powers never get their stability. Not tested. The rule changes
**Choice.** "+1 a month" is a bad rule: stability moves 10% a month toward its target, so +1 a month ends at +10, more than the Welfare plan (+6), for the four strongest countries.
**New rule.** A great power has +5 stability as long as it is one.
**Code.** society.js, the target `ts` of stability: +5 if `G.rank[c] <= 4`, for every country. Texts: world2.js `RANKB` and the document (DIP-10): "+5 stability while it lasts". Also there: "+10 on every deal, but not on alliances" (that is how the code works).
**The player sees.** A line "Great power +5" in the reasons for stability.
**Old save.** Stability rises over about a year. **Check.** Germany with and without the rule after 24 months: +5, within 1 point.

## BUG-10 Sabotage is permanent. Not tested
**Rule.** The damage ends after six months, as promised.
**Numbers.** −15% output in the region for 182 days, then back. A second sabotage of the same region starts the six months again and does not add up.
**Code.** politics.js:287. Do not change `G.hm`. Put { country, region, 0.85, until } in `G.timed` and use it in econ.js where hex output is summed. The economy designer can use the same list for BUG-53.
**The player sees.** "Output in Attica −15% until 24 June 2027", and a line when it is over.
**Old save.** Old damage has no mark and stays. **Check.** Output before, on day 10 and on day 200: 100%, 85%, 100%.

## BUG-36 Reservists come late, and output falls for good. Not tested
**Rule.** Called reservists all arrive after 30 days. Output is 3% lower for the 12 months until the next call.
**Numbers.** They do not use training places and do not slow other training. Up to 12 brigades, stability −3, as today. Output −3% while `so.mobil > 0`.
**Code.** society.js `mobilise` (remove `prod *= 0.97`, mark queue entries `r: 1`); sim.js training loop (entries with `r` all count down); econ.js, beside `lawPen`.
**The player sees.** Before: "12 brigades on 24 January. Stability −3. Output −3% for a year." After: "Stability 48 to 45", and a line when output is back.
**Old save.** If `so.mobil > 0`, divide `prod` by 0.97 once. Older losses cannot be found and stay. Brigades still in the queue arrive within 30 days.
**Check.** Greece, 12 called: all there on day 30 (before day 120). Output back after 12 months.

## BUG-48 Leader and regime texts promise effects that do not exist. Not tested
Small effects become real, big words go.

| Text | Choice | Number and place |
| --- | --- | --- |
| Technocrat: research a little better | make true | research points +5%, econ.js `rpRate` |
| Reformer: urban professionals approve | make true | +0.2 a month up to +15, politics2.js `monthly`, like the Populist |
| Democracy: better trade with democracies | make true | a trade deal between two democracies gives 0.6% output instead of 0.4%, politics.js `unionBonus` |
| Hybrid: media pressure comes cheap | make true | legitimacy −3 instead of −6, ui2.js `media` |
| Hybrid: rigging comes cheap | make exact | "Rigging comes out in 15% of cases, 35% in a democracy" |
| Autocracy, one-party states: cheap repression | make true | arrests cost 1 legitimacy instead of 3, a state of emergency half its price, local.js `arrests`, society.js `setOhal` |
| One-party states: cheap mobilisation | make true | a stricter law costs 2 stability a step instead of 4, society.js `setLaw` |
| Junta: war support high | make exact | "War support +10 when it takes power" |

**Old save.** Works at once. **Check.** One test per line: value with and without the leader or regime.

---

# I. What changes for the whole game
- The war in Ukraine can end in another way. Seed 7: before, Kyiv fell on day 834 and Russia took 1,291 hexes. Now a ceasefire came on day 651 (434 hexes). Seed 991: before, a ceasefire on day 863 (387 hexes). Now it still went on at day 900, 25% lost. In the last 3-year runs, with all fixes in the copy, it ended on day 528 (seed 7) and 681 (seed 991). I did not check how much land changed there. Causes: Russia no longer starves (34,190 men before) and marches differently. Chance also plays a big part.
- Offensives in mountains are slower, but no army is lost without a battle.
- Processor time: my 3-year runs took 14 to 18 ms a day in the end, but the machine was shared. The tech lead must measure it (BUG-4).

# J. Questions for the CEO
1. **How often should a beaten brigade be destroyed?** (a) As today, and the text says the real chance. (b) Much more often. (c) Always at the second defeat in four days, as the document says. **Recommendation: a.** With (b) every even war was decided within 18 months.
2. **How hard should sanctions hit?** (a) Hard: a war without a reason costs about 9% of output in the first month. (b) Half of that. (c) As weak as today. **Recommendation: a.** You see it at once, and it gives reasons for war a value.
3. **Computer countries and ships.** (a) Release 1 only ends wars in which nobody can reach the other, and landings by computer countries come later with the other sea rules. (b) Wait with release 1 until they can land. **Recommendation: a.** Landings are a new system.

# K. Not sure
- The Greek offensive: with two of three seeds the army holds only 17 hexes after 8 months. On 202 and 208 of 240 days it made no new attack while a target lay beyond supply. Greek strength plays a part too. If this feels too slow, lower the days 20 and 60 to 14 and 40, not the rule.
- All war tests are single runs per seed, and even wars change their winner with the seed. Use at least 5 seeds before release.
- The even-front table was run before the last changes to sanctions, relations and border troops. Those should not matter for it.
- Not in the copy at all: the lines marked "Not tested".
- One hex per check still had more than six brigades (BUG-32).
