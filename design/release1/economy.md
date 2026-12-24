# Release 1: rules for economy and society

Systems Designer, 24 December 2026. Rules for BUG-1, 2, 6, 7, 8, 11, 13, 17, 21, 50, 51, 52, 53, 54, 55, 56.

- Working copy with these rules: `/home/claude/team/release1/lab_economy/game/`. Every change is one line pair (old text, new text) in `lab_economy/patch.py`. A programmer can read the exact code there. The live game was not touched.
- "Lab" means measured in that copy: 3 years, same luck in every run, light mode (economy, society, votes and timed works; no marching, no cards, no decisions by computer countries).
- Rules that are NOT in the copy yet: Sea lift, the button blocks for mines and universities, all new button texts, showing the reserve, blackouts and flu as short losses, droughts and harvests in the food price, autonomy in the uprising card.

## 1. The rules

### BUG-6 Small monthly gains in integration are lost
**Rule.** Integration stays a whole number. A gain of 2.2 a month gives 2 points in some months and 3 in others, so the total is exact over time.
- Helper in core.js: `m = year * 12 + month`, `part(v) = floor(v * m) - floor(v * (m - 1))`.
- Use it at: sim.js:242 (monthly growth), local.js:83 (schools, 0.6), economy2.js:48 (programmes: 2 / 1.5 / 0.3 a month).
- Numbers do not change. They now arrive: schools +7 in a year, a national programme +11 in three years.
- **Player sees:** the time the design document promises: 3 years for own people, 4 for a close culture, 7 for others (it was 8.3).
- **Old save:** nothing to convert.
- **Test:** foreign land at 0%, after 3 years.

| Land at 0%, after 3 years | Before | After |
| --- | --- | --- |
| Nothing | 36 | 43 |
| Minority schools, 1 year | 36 | 51 |
| National programme | 36 | 54 |
| Region programme, 2 years | 59 | 78 |
| National unity plan | 72 | 86 |

### BUG-7 Unrest stops 8 points before its target
**Rule.** Every five days unrest moves 6% of the way to its target, but at least 1 point, until it is there.
- society.js:47: `d = round(target) - now; now += sign(d) * min(|d|, max(1, round(|d| * 0.06)))`.
- **One result must be fixed with it.** Today talks and arrests last only because unrest gets stuck. With the rule above their effect would be gone in about ten weeks. So:
  - Talks: at the end unrest -15, then the target stays 10 lower for a year.
  - Arrests: unrest -12 at once, then the target stays 8 lower for 120 days. Not when they backfire.
  - Curfew: unrest -10 at once in the district, target -24 for 30 days. Without this a curfew would work no faster than police patrols.
  - Uprising card, "Offer autonomy and rights": also starts Regional autonomy there, so the drop of 40 does not vanish.
- A measure stops counting on its last day (`local.js build()`: skip when `until < day`). Today it can run on to the next 1st of the month.
- **Old save:** unrest starts to move toward its true target from the first day.

Hakkâri, average unrest (do nothing: before 39 all the time, after 44, 42 after a year, 31 after three years):

| Measure | Before | After |
| --- | --- | --- |
| Police patrols, 90 days | 39 to 39 | 33 after a month, back to 43 when they leave |
| Curfew, 30 days | 33, then stuck at 36 | 23 after a month, back to 43 later |
| Talks | 34, then stuck at 35 | 33, stays 11 lower for a year |
| Minority schools, 1 year | 39 to 39 | 37 after a month, 7 lower for the year |
| Autonomy | 35 down to 25 in three years | 27 after 3 months, 16 after three years |

**Balance.** Unrest now follows the state of the country. Türkiye is more tense in the first year (average 18 instead of 15) and calmer after three (7 instead of 15). This gives 3.5% more output and about 3.5 more stability in the do-nothing run. Hexes with protests in the whole world after three years: 178 before, 400 to 750 after. No uprising in any run.

### BUG-8 Resettlement
**Rule.** Shares of cultures use `part()` too (local.js:82). Resettlement moves 1.8 points a month (was 1.2) and costs 0.04% of GDP a year (was 0.08%).

| Measure | In two years | Cost a year | Price in anger |
| --- | --- | --- | --- |
| Bilingual integration | 14 points | 0.01% of GDP | unrest target +2, minorities -2 |
| Resettlement | 43 points | 0.04% | unrest target +5, minorities -6, nationalists +4 |
| Forced assimilation | 60 points | none | unrest target +16, minorities -20, legitimacy -4, democracies -8 |

- **Test** (share of our people in a region with 8% after the first month): bilingual 31 before, 22 after two years. Resettlement 31 before, 49 after. Assimilation 57 before, 65 after.
- **Old save:** running measures continue at the new speed.
- Note: before, bilingual worked at 1 a month instead of 0.6. It is now slower, as its text says ("slowly").

### BUG-50 Growth ignores the real change of output
**Rule.** Growth is the change of real output against twelve months ago. The old number stays and is called "trend".
- econ.js:151 to 164: `e.trend = g`. `e.hist` holds the last 12 monthly GDP values. `e.growth = (gdp / hist[0] - 1) * 100`.
- `hist` stores GDP without short losses (BUG-53), so a strike does not give a false boom a year later.
- Mood uses `felt(c)` = growth limited to -8 to +8, because a lost war can now give -30%.
- Real growth swings more than the trend, so its weights go down by about a quarter: stability 2 to 1.5, business 4 to 3, urban professionals 2 to 1.5, workers in a recession 6 to 4.5 (society.js:64, 65, 69, 82), votes growth/8 to growth/10 (politics.js:350). economy2.js:44 and politics2.js:141 use `felt` with the old weights.
- **Player sees:** "Output 3.3% higher than a year ago. Trend: 3.4% a year."
- **Old save:** `hist` is filled from GDP and the old growth number, so nothing jumps. Tested with a save from day 100: growth 2.05 before loading and 2.05 a month later.
- **Test:** after 12 months the number on screen equals today's GDP divided by the GDP written down a year earlier.

### BUG-53 Losses that should last a month are permanent
**Rule.** Short losses are kept in a list and end by themselves. They never touch `prod` or `hm`.
- Country: `e.tmp = [{ v: -0.06, m: 1 }]`: output times (1 + v) for m monthly rounds, then the entry is deleted (econ.js country()).
- **General strike, "Wait it out":** output -6% for one month. Text: "Output -6% for one month; workers -6." The old -1.5% for one month would be too small to notice.
- **Curfew:** output in the district -10% while it lasts, at least one monthly round, read from `G.local`. Text changes from 3% to 10%, because 3% of one district for a month is no price.
- Also use the list for: Rolling blackouts, -2% for one month (events.js:75), and closing schools in the flu card, -1% for three months (events.js:78). BUG-10 (sabotage, six months) and BUG-36 (reservists) can use the same list.
- **Old save:** output lost in past strikes and curfews stays lost, because the save does not say how much it was.
- **Test:** strike on day 1, output after three years against no strike: before -1.5%, after 0.0%.

### BUG-55 Production sliders do not stay
**Rule.** The slider you move stays exactly where you put it (5% to 80%). The other two share the rest in the proportion they had, each at least 5%.
- New `Econ2.setLine(c, k, v)`; ui3.js:106 calls it. Example: military 15, consumer 55, export 30. Export moved to 80 gives 5 / 15 / 80. Before it gave 53% export.
- The full range is now reachable, so extremes get a price:
  - Export growth: `(min(exp, 0.5) - 0.3 + max(0, exp - 0.5) * 0.3) * 4 * inputs * deals` (economy2.js:52). Above 50% each point brings less than a third.
  - Shortage of consumer goods: below 35% consumer goods, stability target -0.15 for each point missing (society.js:82).
- **Old save:** sliders keep their values.

| Türkiye, 3 years | Before (one drag) | After |
| --- | --- | --- |
| Export to 50% | output +1.0%, stability +0.6 | +1.9%, +0.8 |
| Export to 80% | +2.1%, +1.1 | +2.0%, -3.4, workers -14 |
| Military goods to 80% | strength +14%, output -2.5%, stability -2.7 | +28%, -6.6%, -9.6 |

### BUG-51 Programmes and universities can be stacked
**Rule.**
1. At most three programmes run at the same time (decision 2 below).
2. A hex can be in only one running programme of the same type. A national industry programme blocks a regional industry programme until it ends.
3. One university per hex, only in a city, at most ten in the country. Text: "Research +2%, output of the hex +5%. 3 of 10 built."
- `Econ.canProg(c, type, scope, area)` gives ok or the reason. `startProg` asks it, so computer countries obey too. The button shows the reason: "Covered for 14 more months" or "Three programmes are running already".
- Bug found on the way: a programme on a hex with a mine lowered it from 2.0 to 1.8 (econ.js:214). A programme may never lower a hex.
- **Old save:** programmes and universities that exist keep running and keep their bonus. New ones wait until the number is below the limit.
- **Test:** "Industry, Istanbul region" tapped ten times. Before: output +11.5%, debt +33 points. After: +1.7%, +3.3 points, nine taps refused with a reason.

### BUG-52 Energy and infrastructure programmes give less than promised
**Rule.**
1. **You pay for what can gain.** Cost a year = rate x output of the area x how well it fits (0 to 1). Rates: district 24%, region 12%, country 2.4% (were 20%, 12% and 1.2% of everything). Every type now costs about 1.8 to 2 years of its later gain.
2. **Infrastructure** fits everywhere: 1.0 instead of 0.6. So it gives the promised 20, 12 and 4%, and costs more than before.
3. **Energy** builds power plants. It adds own energy: 40% of what a district uses, 24% for a region, 8% for the country. It works everywhere and does not change `hm`. Cost in total: 1.25 years of the import price of that energy at a normal world price. Stored in the existing field `e.eBoost`, now a share of the country's demand (econ.js:113 and 130).
4. A better hex makes more of everything: food, tourism and energy grow with `hm` like output does (econ.js:108 to 111). So the farming programme brings food and the tourism programme brings tourists.
5. A programme calms and integrates only as much as it invests: calm and integration times the average fit. An energy programme does neither. Without this, a cheap programme would be the best police.
- "Green transition" (+4% of demand) and the technologies Renewables and New nuclear power use the same field, so they now give the promised share of demand. Before, Renewables gave Türkiye 5 units of 540.
- **Old save:** running programmes keep their old cost. Energy programmes switch to the new effect for the months left.

| Türkiye | Before | After |
| --- | --- | --- |
| Infrastructure, country | output +2.5%, debt +3.0 | +4.0% (+5.2% with calmer land), debt +5.4 |
| Infrastructure, Ankara region | 7.5% there | 12.7% there |
| Energy, Ankara district | output +2%, no energy | 14 units of energy for $3.1 bn |
| Energy, country | about 3 units (calculated) | 41 units, imports $9 bn a year lower, for $9.3 bn once |

### BUG-13 Plans that promise effects that do not exist
| Plan | Missing | Rule |
| --- | --- | --- |
| Industrialisation | Cheaper factories, less farm output | Industry programmes cost up to 20% less, food -5% (both grow over two years) |
| Military build-up | Neighbours more tense | -5 relations with every neighbour when you add it, like Kin outreach (-10) |
| Education and science | Productivity later | Trend growth +0.4 points, growing from year 3 to year 4 |
| Energy independence | +12% was of own energy, not of demand; sellers annoyed | +12% of our demand; -5 relations with the three largest energy sellers |

- Code: econ.js:4 to 16, 130, 133, 159, 233, 277 to 291. The relation changes are for the player, as with Kin outreach today.
- **Test, Energy plan:** energy balance before +4 units, after +63 (Türkiye) and +177 (Germany). Output 0.0% before, +0.4% and +0.3% after, for 0.4% of GDP a year.
- **Old save:** running plans get the new effects from the next month, without the change in relations.

New button texts (each number at full strength, reached after two years):
- Industrialisation: "Growth +0.6 points, industry programmes 20% cheaper. Farmers -8, food -5%."
- Military build-up: "Training a third faster, upkeep -15%. Workers -6, relations with neighbours -5."
- Infrastructure: "Output +3%, supply reach +10%. Costs 0.5% of GDP a year."
- Education and science: "Research +25%, growth +0.4 points from year 4. Armed forces -5, business -3."
- Energy independence: "Own energy +12% of our demand. Costs 0.4% of GDP a year, three energy sellers -5."
- Rural development: "Food +15%, farmers +12. Business -6."
- Tourism and services: "Tourism income +20%, halved in war or emergency."
- Welfare: "Stability +6, workers +12. Costs 1% of GDP a year, business -8."
- National unity: "Integration twice as fast, unrest target -8, minorities +12. Nationalists -10."
- Kin outreach: "Claims take 40% less time. Relations with neighbours -10."
- Fiscal discipline: "Interest -1 point, spending -1% of GDP. Growth -0.5 points, workers -10."

### BUG-17 Small countries cannot research
**Rule.** Points a month = `max(sqrt(GDP), 15 + 0.625 * sqrt(GDP)) * education / 4 * bonuses` (econ.js:250, GDP in $ bn). Türkiye and everyone larger keep today's speed.

| Country | Points a month | Technologies in 30 years, of 26 possible |
| --- | --- | --- |
| Montenegro | 3.6 to 19 | 4 to 17 |
| Kosovo | 4.2 to 20 | 5 to 17 |
| Estonia | 7.5 to 22 | 10 to 18 |
| Serbia | 11 to 24 | 13 to 20 |
| Greece | 20 to 29 | 19 to 22 |
| Türkiye | 35 to 35 | 25 to 25 |

With education at the minimum of 2%, a small country finishes 9 to 11, so the slider matters. Technologies by calculation, cheapest first, not by a 30-year game. **Old save:** faster from the next month.

### BUG-21 A surplus is lost when the debt is 0
**Rule.** Debt may go below zero. Below zero it is the state reserve. It earns no interest and has no limit. Everything you pay for comes out of it first.
- econ.js:184, events.js:18 (`earn`), peace.js:117: remove `Math.max(0, ...)`. Interest = `max(0, debt) * rate`.
- **Player sees:** "Reserve $130 bn" instead of "Debt 0%" on the Economy page and in the top bar.
- **Old save:** works, the first surplus starts the reserve.
- **Test:** debt 0 and a surplus of $120 bn a year. A month later: before debt 0, after reserve $10 bn.

### BUG-2 The world food price never moves
**Rule.** Each month: `r` = world food made / world food needed, compared with day 1. Target price = `1 - 3 * (r - 1)`, between 0.6 and 2.5. The price moves 15% of the way.
- So 5% less food in the world makes it 15% dearer. War, unrest and occupied farmland push it up. Better farming pushes it down.
- A drought anywhere adds 0.10 to the price, a record harvest takes away 0.05, whatever you answer.
- A country that lacks food gets inflation from a high price, by the same formula as energy (econ.js:191).
- Trade row: "World food price 94% of normal."
- econ.js:73, 114 to 117, 133. **Old save:** the first month sets the comparison, the price starts at 1.0.
- **Test:** before 1.00 in every run. After three quiet years 0.94, because several countries research higher crop yields.

### BUG-11 A mine can be built anywhere
**Rule.** Only in a hex with a resource, one mine per hex (`G.projects` knows them). It adds half of the hex's output, but at most its own price a year.
- Why the limit: today a mine in Essen costs $4.4 bn and adds $74 bn a year.
- econ.js:244 with `mineGain(c, h)`. New `Econ.canProject(c, kind, h)` for the button and for computer countries. Reasons: "No resource here", "Already a mine".
- Button text: "Mine: $1.3 bn, 210 days, then output here +$0.3 bn a year and its energy +50%." (Türkiye has 73 such hexes. The gain is 0.06 to 1.3, half of them above 0.3.)
- **Old save:** mines that exist keep their bonus.
- **Test:** mines in the five richest hexes of Türkiye. Before: output +9.8%. After: +0.4%, and in the game the button refuses hexes without a resource.

### BUG-1 Two technologies without effect
- **Sea lift.** Transport 30% cheaper and 30% faster: 520 km a day instead of 400 (ui.js:505, and the price from BUG-16 times 0.7). The range stays 1,500 km. Text: "Sea transport 30% cheaper and faster."
- **Professional training.** New brigades and replacements arrive with 25% experience, like the brigades of the first day. Value 0.1 becomes 0.25 (econ.js:58); sim.js training line and sim.js:192. Worth 6% strength. Text: "New soldiers start with 25% experience."
- **Test:** with the technology, a new brigade shows 25% experience. A trip of 1,000 km takes 3 days, without it 4.
- **Old save:** works for brigades trained from now on.

### BUG-54 Cards that promise effects that do not exist
- **Border posts, "Bring back checks":** unrest target -5 for two years in every hex on a land border. `e.bchk = day + 730`, read in `Local.build()`. Text: "Nationalists +6; unrest target -5 along our borders for two years; output -0.3%."
- **Empty base, "Take it over":** equipment +5% and its limit +5% for five years, costs 0.1% of GDP a year for the same five years. `e.base = 60` months, read in econ.js country(). Text: "Equipment +5% for five years, armed forces +5; costs 0.1% of GDP a year."
- **Old save:** a card answered before stays as it was.
- **Test:** after the card the budget shows the cost for 60 monthly rounds, then it ends. Border hexes fall 5 below the same run without checks.

### BUG-56 Stability below zero
**Rule.** Stability, legitimacy and war support always stay between 0 and 100. All changes use `stab(c, v)`. As a safety net, `Nation.daily()` limits all three for every country once a day.
- Lines that subtract without a limit: society.js:125, 131, 139; events.js:205; ops.js:117; politics.js:288; world2.js:409.
- **Test:** take 500 stability from a country. It shows 0, and 0 the next day. **Old save:** repaired on the first day.

### Extra: welfare must do what its text says ("Workers and stability")
Not on the list, but the reason why one recipe won. See decision 1.
**Rule.** Each point of GDP below the starting welfare: stability target -1. Each point above: +0.4. Workers as today, 4 a point (society.js:82).

| Türkiye | Before | After |
| --- | --- | --- |
| Welfare -5 points | stability -0.8 | -6.8 |
| Welfare 22% to 3% | stability -3.1, output 0 | -26, output -4% |
| Welfare +10 points | +1.6 | about +6.6 |

## 2. How the fixes work on each other
- BUG-7 makes unrest true, so it also makes talks, arrests and curfews short. The holding effects above belong to the same fix. Do not ship BUG-7 without them.
- BUG-50 and BUG-7 together: calmer land is more output, more output is growth, growth is stability. The lower weights in BUG-50 keep this circle small.
- BUG-55 makes extremes reachable, so the price of extremes must ship with it.
- BUG-52 makes some programmes cheap, so calm must follow the money (rule 5 there).
- BUG-21 makes savings real, so BUG-51 and the welfare rule must ship with it. Otherwise the recipe also fills a treasury.
- **Order of building:** BUG-6 and 8, BUG-7 with holds, BUG-53 then BUG-50, BUG-51 with 52 and 11, BUG-55 with welfare, BUG-21, then the rest.

## 3. The recipe, before and after
Difference from doing nothing, 3 years. "Recipe": welfare 3%, education 8%, infrastructure 6%, exports to the end, five plans, nine trade deals. "On credit": the same, but welfare stays and exports 50%.

| Run | Output | Stability | Debt, points of GDP |
| --- | --- | --- | --- |
| Türkiye recipe, before | +28% | +15 | -29, rest lost |
| Türkiye recipe, after | +18 to +23% | -13 | -28, and $130 bn saved |
| Germany recipe, before | +23% | +12 | -64 |
| Germany recipe, after | +18% | -28 | -64, and $1,500 bn saved |
| Türkiye on credit, before | +21% | +16 | +22 |
| Türkiye on credit, after | +17 to +22% | +14 | +22 |
| Germany on credit, before | +17% | +13 | +13 |
| Germany on credit, after | +17% | +14 | +17 |

The free lunch is gone: cutting welfare now costs the country its calm. Investing in everything on credit is still the best way to grow. It costs debt, but not enough. Its two free parts are the nine trade deals (+3.4% output for nothing) and education at 8%. Trade deals become real contracts in a later release (ECO-15), so I leave them.

Other checks, Türkiye, 3 years, before and after: taxes +10: output -4.2% and -5.2%. Education 8%: +5.2% and +1.8% (it depends on which technology is ready first). Money printing: stability -16 and -24. Three national programmes: +10.9% before (five at once, debt +14), +10.8% after (three, debt +12).

## 4. What a forecast shows before the tap
**One source.** The forecast must use the same functions as the monthly round. Split econ.js country() and society.js monthly() into `Econ.trend(c, e)`, `Soc.groupTarget(c, e)` and `Soc.stabTarget(c, e)`. The forecast calls them twice, now and with the new value, and shows the difference. Then text and game cannot drift apart.

All sliders act on the 1st of the next month. Money changes at once then, stability moves 10% of the way each month, most of it within a year.

Sentences, with Türkiye on day 1 as the example (GDP $1,640 bn):

| Slider | Sentence | Rule behind it, per point |
| --- | --- | --- |
| Taxes 30 to 35% | "From 1 January: +$82 bn a year. Trend growth -0.75 points. Business -15. Stability about -2." | GDP x 1%. Above start: trend -0.15, business -3. Below start: trend +0.08, business +3 |
| Military 2.1 to 2.5% | "$6.6 bn more a year. Equipment limit 110%, reached at $38 bn. Money above that buys nothing. Armed forces +3." | Limit reached at twice the upkeep. Army +8. Stability +0.35 |
| Welfare 22 to 17% | "$82 bn saved a year. Workers -20. Stability about -6." | Workers 4. Stability -1.2 below start, +0.6 above |
| Education 3.5 to 4.5% | "$16 bn more a year. Research 35 to 45 points a month. Trend +0.1. Urban professionals +5." | Research grows in step with the slider |
| Infrastructure 2.5 to 3.5% | "$16 bn more a year. Trend growth +0.2 points. Stability +0.3." | Trend 0.2 |
| Intelligence 0.15 to 0.3% | "$2.5 bn more a year. Agents 12 to 24." | `Pol.agents` |
| Military goods 15 to 50% | "Equipment limit +20%. Trend growth -0.9 points. Consumer goods fall to 32%, exports to 18%." | Limit +0.6 x inputs for each point above 10%. Trend -0.015 a point |
| Consumer goods 55 to 80% | "Workers +8, urban professionals +6. Prices a little lower. Trend growth -0.35." | Below 35%: stability -0.15 a point |
| Export goods 30 to 50% | "Trend growth +0.65 points. Consumer goods fall to 39%." To 80%: "Trend +1.0. Consumer goods short: stability -3, workers -14." | See BUG-55 |

**Programmes.** One sentence form: "Costs $X a year for N months ($T in total). Then output there +$Y a year (+Z%). While it runs: unrest target -U, integration +I a month." If only a few hexes fit, add "Few places here suit it." Numbers from the lab, `node check.js fc`:

| Türkiye | Country, 36 months | Istanbul region, 24 months | Ankara region, 24 months | Hakkâri region, 24 months | Ankara district, 18 months |
| --- | --- | --- | --- | --- | --- |
| Industry | $25 bn a year, output +$43 bn (+2.6%) | $30 bn, +$32 bn (+13%) | $11.9 bn, +$12.6 bn (+10%) | $0.09 bn, +$0.1 bn (+2%), few places | $23 bn, +$21 bn (+20%) |
| Infrastructure | $39 bn, +$66 bn (+4%) | $30 bn, +$32 bn (+13%) | $14.8 bn, +$15.7 bn (+13%) | $0.47 bn, +$0.5 bn (+13%) | $26 bn, +$24 bn (+22%) |
| Agriculture | $26 bn, +$49 bn (+3%) and food | $15 bn, +$15 bn (+6%) | $8.9 bn, +$10 bn (+8%) | $0.23 bn, +$0.2 bn (+6%) | $14 bn, +$13 bn (+12%) |
| Tourism | $27 bn, +$47 bn (+3%) and tourists | $30 bn, +$32 bn (+13%) | $11.7 bn, +$12.4 bn (+10%) | $0.47 bn, +$0.5 bn (+13%) | $23 bn, +$21 bn (+20%) |
| Energy | $3.1 bn, own energy +43 units, imports -$9 bn | $2.2 bn, +20 units, -$4.2 bn | $1.1 bn, +10 units, -$2 bn | $0.03 bn, +0.3 units | $2.1 bn, +14 units, -$3 bn |

Unrest target while it runs, at full fit: district -10, region -8, country -2. Integration: +2, +1.5, +0.3 a month. The final gain is a little above 20, 12 and 4% because each month builds on the last.

**Local measures.** "Unrest here 43. Target 43 to 31. About 31 in ten weeks, back up when the patrols leave on 24 March." Target from `Local.build()`, time = points divided by 6 a month near the target.

**After the tap (UI-9).** When a programme or measure ends: "Industry in Ankara finished: output $117 bn to $130 bn." The start value is saved in the programme (`p.y0`).

## 5. Lines of the design document that change
- ECO-1: a surplus without debt becomes a reserve. Growth is real output against a year ago. Welfare cuts lower stability.
- ECO-2: the four plans as in BUG-13.
- ECO-3: cost follows fit, energy programmes, three at a time, one of a type per place, university limits, mines only with a resource and at most their price a year.
- ECO-4: extremes cost: less from exports above 50%, stability below 35% consumer goods.
- ECO-7: the food price moves too.
- SOC-2: talks and arrests keep a place calmer for a year and for 120 days.
- EVT-3: the two cards of BUG-54.

## 6. Decisions for the CEO
1. **Should cutting welfare really hurt?** (a) Clearly: each point costs 1 stability. (b) Mildly: half of that. (c) As today, almost nothing. I recommend (a): it is the only change that stops the one best recipe. The tables above use (a).
2. **How many investment programmes may run at once?** (a) Three. (b) Five. (c) No number, only money and one of a type per place. I recommend (a): each start becomes a choice, and you see its result before the next one.

## 7. What I am not sure about
- Russia ends the three years at 27 to 31 stability instead of 32 to 35. A civil war needs less than 14. I did not test longer than three years.
- Research speed decides when Automation arrives, and that is 4% of output at once. So differences of up to 4% output between two runs can come from timing.
- In several runs the Turkish election of 2028 had a different winner. That moves groups by up to 14 points and stability by about 1. It also happens in the old game.
- Not measured: everything that is not in the copy (list at the top), and four things that are in the copy but were not triggered in a run: Professional training, border checks, the empty base, and the change in relations from the two plans.
- The old-save test was one Türkiye save (day 100, then 130 full days): no errors, no wrong numbers, save 4% larger.
- Farming and tourism programmes are nearly as good as industry in most places, because almost every hex has some farmland and tourism. Real differences need the goods and factories of a later release.
