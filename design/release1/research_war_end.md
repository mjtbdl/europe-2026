# How wars end in other grand strategy games

Research for "Europe 2026", 24 December 2026. Question of the CEO: how can wars end by themselves, out of what happens in them, between equals and strong against weak?

## How to read this file
- 20 web calls were allowed. All 20 are used: 7 searches and 13 page reads.
- A reading tool pulled the facts out of each page. I did not see every line of the pages myself. Check a number on the page before you copy it into our game.
- Some pages are longer than one read. "Not found" means: not in the part that was read.
- "My sum" means I calculated it from the numbers of the source. "My reading" means it is my judgement.
- For section 7, I also looked at BRIEF.md, DECISIONS.md and the lines about peace and giving up in politics_war.md.

## The most important news
Victoria 3 changed its system seven weeks ago. The old rule (war support falls to -100, then the country gives up by itself) is gone since patch 1.15 of 4 November 2026. The wiki page about warfare still shows the old rule. Both are described below.

---

## 1. Hearts of Iron IV
Source: [HOI4 wiki, Warfare](https://hoi4.paradoxwikis.com/Warfare) (no game version found) and [HOI4 wiki, Defines](https://hoi4.paradoxwikis.com/Defines) (a comment there names 1.17.0).

**1. What counts**

| Thing | Effect | Source |
|---|---|---|
| Cities and key places (victory points) in the home land | Their share in enemy hands is the only measure of collapse | [Warfare](https://hoi4.paradoxwikis.com/Warfare) |
| Line where a country collapses | 80% lost, as the normal value | [Warfare](https://hoi4.paradoxwikis.com/Warfare) |
| War support under 50% | Moves the line down, by up to 30 points | [Warfare](https://hoi4.paradoxwikis.com/Warfare) |
| Enemy-friendly government prepared in advance (paid expansion) | Moves the line down, by up to 30 points | [Warfare](https://hoi4.paradoxwikis.com/Warfare) |
| France, special weakness at the start | Moves the line down by 50 points | [Warfare](https://hoi4.paradoxwikis.com/Warfare) |
| Lowest possible line | 20% (Japan has its own exception) | [Warfare](https://hoi4.paradoxwikis.com/Warfare) |
| Holding the capital | Does not end the war. It gives the holder 150 extra war score and a 50% bonus when the game decides who receives the surrender | [Warfare](https://hoi4.paradoxwikis.com/Warfare), [Defines](https://hoi4.paradoxwikis.com/Defines) |

My sum: with no war support at all, the line moves from 80% to 50%.

**2. Who decides.** The game does, at the moment the line is crossed. The surrender goes to the enemy with the most war score. The loser's troops in the connected home land are gone, and the winner receives half of the stored equipment ([Warfare](https://hoi4.paradoxwikis.com/Warfare)). The whole war needs more: the big allies must fall too. Small countries can be forced out once their big allies are down ([Warfare](https://hoi4.paradoxwikis.com/Warfare)). A peace with conditions exists. The settings show a war score ratio of 0.5 and 3 months ([Defines](https://hoi4.paradoxwikis.com/Defines)). I only have the names of these settings, not the full rule.

**3. Time.** No time pressure found on the two pages. Only a block at the start: no surrender in the first seven days ([Warfare](https://hoi4.paradoxwikis.com/Warfare)).

**4. Strong against weak.** Fast: few key cities, close to the border, and low war support. Slow: war support of 50% or more keeps the line at 80%, and a big ally keeps the war alive after the small country has fallen. (My reading of the rules above.)

**5. Players.** No source found within the limit.

---

## 2. Victoria 3

### 2a. Old system (before 1.15)
Source: [Victoria 3 wiki, Warfare overview](https://vic3.paradoxwikis.com/Warfare_overview). The war support part was checked for version 1.9.

**1. What counts.** Every country starts at +100. Each week it loses the sum of these:

| Pressure | Loss per week |
|---|---|
| Always | 0.2 |
| Enemy holds all war goals | 1 (less if only a part) |
| Radical people | 0.015 for each 1% of the population |
| Losses, if no battle was lost | 0.1 for each 10% of the largest possible army |
| Losses, if all battles were lost | 0.4 for each 10% of the largest possible army |
| Land taken: any / over 10% / over 25% | 0.1 / 0.5 / 1 |
| Land taken: over 50% / over 75% / over 90% | 2 / 3 / 10 |

Political lobbies count too, with 0.01 for each 1% of their power. The direction for lobbies that support the war was not clear in what I read.

**The important brake.** An independent country stops at 0. It goes lower only if the enemy holds its capital state or all of its war goals. A country that is not a target of any war goal has no such brake.

**2. Who decides.** At -100 the game ended it: the country was out, and every demand against it came true. Before that, a country could give up freely at any time, or all countries with a war goal in the war could agree on a peace.

**3. Time.** Very weak alone, only 0.2 a week. My sums, with constant pressure:

| Situation | Loss per week | From +100 to -100 |
|---|---|---|
| Nothing happens | 0.2 | Never. It reaches 0 after 500 weeks and stops there |
| War goal lost, about 5% of the land lost | 1.3 | about 154 weeks (3 years) |
| War goal, capital and 60% of the land lost, half of the army lost in lost battles | 5.2 | about 38 weeks (9 months) |
| The same, but over 90% of the land lost | 13.2 | about 15 weeks (3.5 months) |

This is the best example of "no fixed length". The same rule gives 3 months or 3 years, and only events decide which.

**4. Strong against weak.** Fast: over 90% of the land costs 10 a week, more than everything else together. Slow: keep the capital and one war goal, and will cannot pass 0.

### 2b. New system (since 1.15, 4 November 2026)
Sources: [Victoria 3 wiki, Patch 1.15](https://vic3.paradoxwikis.com/Patch_1.15) and a [copy of developer diary 196](https://patchbot.io/games/victoria-3/articles/2104-dev-diary-196-state-and-revolution-update-115-now-live).

- War support is now 0% to 100%, and it can recover during a war.
- The start value shows how much the country wanted this war.
- It moves with battles, land taken, progress on the war goal, war damage, a shrinking economy and the length of the war. **No numbers are published in these two sources.**
- Low support hurts at home and at the front: more radicals, a weaker army, restless subject countries.
- Zero no longer means giving up by force. Two sides that are both worn out end in a draw.
- A war goal can be won during the war: hold the place long enough, and it is yours, while the war goes on. The loser gets a free goal to take it back.
- The computer now guards its core land much more strongly in peace talks.

**5. Players.** No player source found. The developers removed the automatic end, but the two sources give no reason for it.

---

## 3. Europa Universalis IV
Sources: [EU4 wiki, Warfare](https://eu4.paradoxwikis.com/Warfare) (war score checked for 1.29) and [EU4 wiki, War exhaustion](https://eu4.paradoxwikis.com/War_exhaustion) (checked for 1.30). Both checks are old. Later patches may differ.

EU4 has three separate numbers. War score says who is winning. War exhaustion says how tired the country is. War enthusiasm says how long the computer wants to go on.

**War score (-100 to +100),** from [Warfare](https://eu4.paradoxwikis.com/Warfare)
- All battles together: at most 40.
- Holding the war goal: grows over time, at most 25.
- Taken land and blocked ports count too. I did not find their numbers.
- 100 needs the whole enemy country taken and nothing of your own lost. Without that, 99 is the top.

**War exhaustion (0 to 20),** from [War exhaustion](https://eu4.paradoxwikis.com/War_exhaustion)
- All provinces taken: +0.5 a month. All ports blocked: +0.1 a month.
- Losses in battle: a small country gets more tired than a large one from the same losses.
- Each point: +1% unrest, -1% manpower recovery, -2% goods produced.
- In peace it falls by 0.1 a month. Diplomatic points can lower it as well.
- My sum: a fully taken and blocked country needs about 33 months to reach 20.

**War enthusiasm of the computer,** from [Warfare](https://eu4.paradoxwikis.com/Warfare)

| Thing | Value |
|---|---|
| Start of the war | +45 |
| Each month | -0.75 (so this part is 0 after 60 months) |
| Still holds its own capital | +5 |
| Provinces under siege | down to -20 |
| Provinces taken | down to -40 |
| War exhaustion | -1 for each point |
| Own army strength | -20 to +20 |
| Strength of both alliances (war leader only) | -20 to +20 |
| Recent gains or losses (war leader only) | -20 to +20 |
| Rebels at home | down to -20 |

Above 20 is high, 0 to 20 is medium, below 0 is low.

**2. Who decides.** Mostly the computer country, by adding reasons for and against an offer. One point of war score is +1, one point of demand is -1. Under 10 war score it refuses every demand. At 100 the loser has to accept. The computer usually surrenders fully when it gets there ([Warfare](https://eu4.paradoxwikis.com/Warfare)).

**3. Time.** Strong. The -0.75 a month acts like a hidden clock of five years. My sum: equal countries where nothing happens reach 0 after about 67 months (45 + 5, divided by 0.75). There is also a push against a player who is winning and does not stop: from 66.6 war score and 5 years on, exhaustion rises faster every month. This hits human players only ([Warfare](https://eu4.paradoxwikis.com/Warfare)).

**4. Strong against weak.** Fast: land taken (-40), weak army (-20), weak alliance (-20) and recent losses (-20) come together. My sum: 45 - 100 = -55 in the first month, if all of it happens at once. Slow: strong allies. But the war leader can also be left alone, because each independent enemy can sign its own peace.

**5. Players.** No source found. One Steam thread was opened, but it was about something else.

---

## 4. Europa Universalis V
Sources: [EU5 wiki, Warfare](https://eu5.paradoxwikis.com/Warfare) (parts checked only for the version before release) and [EU5 wiki, Defines](https://eu5.paradoxwikis.com/Defines) (parts checked for 1.3). A page for patch 1.4 exists and was not read. Treat these numbers as possibly old.

**1. What counts,** from [Warfare](https://eu5.paradoxwikis.com/Warfare)
- All battles together: at most 50.
- Each place taken has its own value:

| Part of a place | War score |
|---|---|
| Any place | 2 |
| Port | +1 |
| Capital of a province | +1 |
| Capital of the country | +5 |
| Each fort level | +0.25 |
| Each point of development | +0.05 |
| People | up to +4 |
| Buildings | up to +10 |

- War goal: the score grows while you reach it and shrinks while you do not. The table shows 25%, 50%, 100% or 125%, mostly 50%. I could not confirm what exactly these percentages limit.
- Blockade counts, number not given.
- War exhaustion, each point: -2% morale for army and navy, -1% production, -1% trade. It falls by 0.1 a month in peace. War without a reason: +1. Breaking a truce: +1.

**2. Who decides.** The computer compares its wish for peace with the price of the offer. War score, its exhaustion and the length of the war make the wish. At least 10 war score is needed for any demand. The wiki says very high exhaustion forces a peace, but gives no limit ([Warfare](https://eu5.paradoxwikis.com/Warfare)).

**3. Time.** It counts in the wish for peace, strength not found. After one year a helper can leave the war with its own peace ([Warfare](https://eu5.paradoxwikis.com/Warfare)). The push against a player who does not stop seems to start after 60 months ([Defines](https://eu5.paradoxwikis.com/Defines)).

**4. Strong against weak.** Fast: a small country has few places, so the capital and one rich city are a large part of it. Slow: forts, and helpers that stay. (My reading.)

**5. Players (opinion, one thread, weak evidence).** In a [Steam thread](https://steamcommunity.com/app/3450310/discussions/0/562545439722868485/) one player is annoyed that a computer ally signed a peace without gains shortly before a total victory, with more than twice the troops. A second player says the same happens in other wars that are already won. The lesson for us: a computer country must not stop while it is clearly winning, unless the player can see why.

---

## 5. Crusader Kings 3
Source: [CK3 wiki, Warfare](https://ck3.paradoxwikis.com/Warfare), checked for version 1.21.

**1. What counts (-100 to +100, one side's gain is the other side's loss)**

| Thing | War score |
|---|---|
| Battles against a ruler, all together | at most 50, by the size of the beaten army compared with all soldiers of that side |
| Enemy ruler captured | +100, so the war is won |
| Heir captured: first / second / third | +50 / +25 / +10 |
| Enemy capital taken | +10, once |
| Other castles and towns | by their share of the whole realm, no exact number given |
| All land of the war goal held | +1 a month |

If the enemy takes back one county of the war goal, this monthly part goes to 0. It returns when the county is retaken.

**2. Who decides.** The leader of the winning side. From +30 it can call for a peace without gains. At +100 it can force its demands. The loser may give up earlier. The computer gives up "eventually" at 100, no exact rule given.

**3. Time.** Only through the war goal. An attacker who takes nothing also loses: the defender starts to gain after a while (length not given). My sum: a side that has won its battles (50) and the capital (10) still needs 40 months of holding the goal, if it takes nothing else. The page describes no tiredness from war.

**4. Strong against weak.** Fast: one captured ruler ends everything, and a small realm loses a large share with each castle. Slow: retake one county, and the monthly gain stops.

**5. Players.** No source found within the limit.

---

## 6. Ideas that several games share

1. **Many pressures, one number.** Land, losses, the capital, the war goal and trouble at home are added up. No single one decides alone. EU4, EU5, Victoria 3. Losses are measured against the size of the country (EU4, Victoria 3, CK3), so a small country tires sooner.
2. **Battles alone do not win.** All battles together are capped at 40 (EU4) or 50 (EU5, CK3). The rest must come from land. In HOI4 only places count for collapse.
3. **The capital is special, but does not end the war alone.** +5 in EU5, +10 in CK3, 150 bonus score in HOI4. In the old Victoria 3 it took away the brake at 0.
4. **Holding what the war is about wins slowly.** +1 a month in CK3, up to 25 in total in EU4, 1 a week in the old Victoria 3, and also in EU5. It rewards the side that has reached its aim and gives the other side a reason to attack again.
5. **Two ways out: collapse and tired peace.** Collapse: too much is lost, the state cannot go on (HOI4, old Victoria 3, EU4 at 100). Tired peace: nobody has collapsed, but going on costs more than it brings (EU4, EU5, the new draw in Victoria 3). Strong against weak normally ends with the first. Equals normally end with the second.

Time is not a shared idea in the same strength. It is strong in EU4, weak in the old Victoria 3, and I found none in HOI4 and CK3 beyond the war goal.

---

## 7. What fits our game (my recommendation, nothing here is decided)

### Fits, and makes wars end by themselves

**A. One visible "will to fight" from 0 to 100 for each country, moved only by events** (from Victoria 3 and EU4).
It falls with brigades lost (as a share of what the country had at the start), land lost, cities and the capital lost, war damage, and a shrinking economy. It rises when land is retaken or a battle is won. The start value shows how much the country wanted the war: defending the home land high, helping a far friend low. The player sees each part with its number.

**B. A collapse line that moves** (from HOI4).
A country collapses when it has lost a certain share of its cities, weighted by size, with the capital counting several times. The line is high when will is high, and low when will is low. Today's proposal for BUG-27 has three fixed steps (capital and 50% of the land, 30% with exhaustion of 55, or 97%). One moving line does the same without jumps, and the player understands it in one sentence. This is the main end for strong against weak.

**C. A draw when both sides are worn out** (from Victoria 3, 1.15).
If the will of both sides is very low, they offer each other peace. This is the main end between equals. It could replace the 180 quiet days proposed for BUG-39. That is a clock, and decision 8 says no fixed length. For a quiet war to end this way, the war must cost something every day: soldiers away from work, output lost, war damage. Then the cost ends it, not the calendar.

**D. Holding the war goal lowers the will of the other side, slowly** (from CK3 and Victoria 3).
It gives a limited war a natural end: you hold what you came for, and the enemy cannot take it back.

**E. A brake for the defender** (from the old Victoria 3).
A country that still holds its capital and has lost little land does not collapse only because its will is low. It can agree to a draw, but it cannot be forced. This is how a weak country can hold out, together with terrain, supply and friends.

### Fits, but later or smaller
- **A cap on what battles can do** (about half of the total). Good, because a beaten army should open the way to land, not replace it. With brigades on hexes this happens mostly by itself.
- **Helpers leave early with their own peace** (EU4, EU5). Good for wars with many countries.
- **Blockade.** Wait until computer countries use ships (decision 7).

### Does not fit

| Idea | Why not |
|---|---|
| Will falls by a fixed amount each month (EU4, -0.75) | It is a hidden clock of about five years. The CEO does not want a fixed length |
| Capturing the ruler wins the war (CK3, +100) | One lucky event ends the war. A modern state has a new leader the next day |
| Full victory only with all land taken (EU4, 100) | Too slow on 20 km hexes, and boring at the end |
| Exhaustion that hits only the human player (EU4) | Goes against "if a country could do it, you can too". Rules must be the same for all |
| All big allies must fall first (HOI4) | Made for a world war. A small war would never end because of one far friend |
| The game signs everything the enemy asked for (old Victoria 3, at -100) | The developers took it out in 1.15. For the player a card with a choice is better |

### Two warnings
- **Do not end a war the computer is clearly winning.** This is the complaint in the EU5 thread. A tired winner should ask for less, not for nothing.
- **A will that only falls is a clock too.** It must be able to rise, or every war has a hidden end date. Victoria 3 made this change in 1.15.

### How to test "organic"
Run the same two pairs many times, one of equals and one strong against weak. The lengths should differ widely. For each end, write down the biggest cause. If one cause ends nearly every war, or if most wars end at nearly the same length, there is a hidden clock.

---

## 8. Not confirmed
- **Player opinion:** only one source (EU5, one thread). None for HOI4, Victoria 3, EU4 and CK3.
- **HOI4:** how losses, bombing and sunk convoys change war support, how war participation is counted, and the full rule for peace with conditions. The settings page shows 1.0 as the base surrender level, while the warfare page says 80%. I could not explain the difference.
- **Victoria 3 since 1.15:** no numbers at all. The size of each pressure is unknown.
- **EU4:** numbers for land and blockade in war score, points per month for the war goal, points per battle. Page checks are old (1.29 and 1.30).
- **EU5:** what raises exhaustion during a war, the level that forces peace, the effect of war length, and changes in 1.4. The settings page was cut off before its war part.
- **CK3:** exact share for each castle, and when the defender starts to gain.
- **Terrain, forts and supply:** I found no direct rule for them in the will to fight. They seem to work only indirectly, by slowing the loss of land. Only EU5 gives forts points (0.25 for each level).
- **Other games** (Imperator, Terra Invicta, a modern-day game): not researched, the limit was reached.
