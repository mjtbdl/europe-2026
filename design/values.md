# Values and their targets (SYS-10)

Each rule has its values in one place, `data/rules.json`. This page says what they should lead to, and how to measure it.
A target is about how the world runs. There is never a target for who wins, or for one country.

Measure: `node tests/values_t.js FOLDER COUNTRY DAYS NUMBERS...` plays games without orders. It prints every war with its causes and the averages.

## Wars, incidents and pacts (3.0)

Values: `rules.json`, `diplomacy`. Measured 28 December 2026 in eight games of three years.

| What | Target | Measured |
|---|---|---|
| Wars that a computer country starts, in three years | 2 to 7 | 6.5 (3 to 10) |
| Share of them where the attacker is weaker | 0.02 to 0.5 | 0.2 |
| Incidents in Europe a month, most of them only in the news | 1 to 4 | 3.3 |
| New alliances in three years | 6 to 30 | 23 |
| Claims in three years | 4 to 20 | 13 |
| New disputes in three years | 2 to 15 | 7 |
| Average stability of all countries, against the game before release 1 (22 games, `balance.js`) | at most 3 away | within 3 in every game |

In those 22 games computer countries started 2 to 8 wars, 4.8 on average. Not reached yet: in three of them Türkiye or Greece, played without orders, ends
a year 9 to 15 points less stable than in the old game (BUG-83), and five times a brigade starved.

The most important ones:

| Value | What it does | When it is too high |
|---|---|---|
| `wars.start` | what speaks against every war | nobody attacks |
| `wars.weaker` | how much a stronger enemy frightens | small countries never dare |
| `wars.ownWars` | how much a war elsewhere holds back | Russia stays quiet for years |
| `wars.reputation` | how long an attack is remembered | one war each and then none |
| `helpers.ally`, `helpers.friend` | how likely others come to help | every war becomes a war of all |
| `incidentReason` | points of incidents that are a reason for war | incidents mean nothing |
| `watch.share` | brigades at a border before the neighbour worries, as a share of its army | nobody notices an army |

## Deals and pressure (3.1)

Values: `rules.json`, `diplomacy`: `deal`, `favours`, `crisis`, `joint`, `provoke`, `archives`, `truth`. Measured 28 December 2026 in two games of three years.

| What | Target | Measured |
|---|---|---|
| Deals between computer countries, in three years | 6 to 30 | 18 (16 and 19) |
| Ultimatums, in three years | 1 to 6 | 2.5 (2 and 3) |
| Share of ultimatums that end without a war | 0.1 to 0.7 | 0.2, from only 5 |

| Value | What it does | When it is too high |
|---|---|---|
| `deal.gets`, `deal.pays` | what one percent of the output is worth to who gets it and to who pays it | everything can be bought, or nothing |
| `deal.landHome`, `deal.landPeople` | why nobody likes to give land away | land never changes hands without a war |
| `favours.fight` | what speaks against a war for somebody else | no call is ever answered |
| `crisis.stronger`, `crisis.weaker` | how much strength counts in a threat | every small country gives in |
| `crisis.word` | what speaks against a promise to stand with somebody | nobody takes sides |
| `crisis.surprise.price` | what speaks against a war without a warning | nobody ever strikes first |
| `joint.start` | what speaks against sanctions | sanctions stay alone |

In the 22 games of `balance.js` computer countries started 2 to 9 wars, 4.6 on average. Not reached yet: in four games more than 800 hexes are in
protest at the end of a year (one in 3.0), most of them in occupied land and in Russia after long wars; three games have 7 to 9 wars, and Estonia, which joins a war
against Russia by the first answer of a card and gets no orders, falls 38 points under the old game (BUG-83). In two games two to seven brigades starve (BUG-84).
Since 3.1 the limit of three enemies at once counts only those who fight for themselves. Who came to help somebody counts in the limit of 14: friends can now be
called later than on the first day.

## Peace (3.2)

Values: `rules.json`: `talks` (ceasefire, prisoners, the peace table, terms, making peace for others) and `after` (occupied land, refugees,
rebuilding, revenge, neighbours, voters). Measured 28 December 2026 in the 22 games of `balance.js`, average of one game of three years.

| What | Target | Measured |
|---|---|---|
| Peace deals | 2 to 8 | 3.6 |
| of these for a whole side at one table | 1 to 4 | 1.7 |
| Swaps of prisoners | 1 to 5 | 2.2 |
| Ceasefires | 0.3 to 3 | 0.4 |
| Attempts to make peace between two others | 1 to 6 | 2.8 |
| Neighbours that arm after a victory | under 30 | 20 |

| Value | What it does | When it is too high |
|---|---|---|
| `talks.share` | what counts at the table: land taken, hits given, own men lost | one kind of help decides everything |
| `talks.opinion.due` | how much a helper insists on its share | no side ever agrees on a peace |
| `talks.divide` | who gets a district: who holds it, kin, claims, promises | land goes to whoever stands there, or never |
| `talks.terms.armyAsk`, `outAsk`, `gasAsk` | how heavy a term is in the war score | nobody asks for it |
| `talks.cease.winning` | what speaks against a pause while an army moves forward | a ceasefire only comes when nobody can win |
| `talks.cease.start`, `talks.broker.start` | what speaks for it from the beginning | every war stops at once |
| `after.occupation.slower` | how much longer a hostile hex takes | no war can be won |
| `after.occupation.anger` | how fast occupied people rise | every occupied town revolts |
| `after.revenge` | what a lost war leaves behind, by its terms | the same war comes again and again |
| `after.neighbours.act` | the fear a country needs before it answers a victory | nobody cares about a victory |
| `after.voters` | what land, dead and money weigh for voters | every war ends a government |

In those games computer countries started 1 to 8 wars, 4.6 on average, as many as in 3.1. Not reached yet: four games have 7 or 8 wars (limit 6; three in 3.1), two have more than 800 hexes in protest (three in
3.1), Estonia is once 14 points under the old game (38 in 3.1, BUG-83), and in one game three brigades starve (BUG-84).

## Fighting (3.3)

Values: `rules.json`: `battle` (the chance to win and what a battle costs), `armies` (size, boldness, reserve, brigades sent home, plans with
allies), `sea` (boarding, landing, places), `soldiers` (conscription). Measured 28 December 2026 with `r33_fighting.js` and in the 22 games of
`balance.js`, average of one game of three years.

| What | Target | Measured |
|---|---|---|
| Attacks with a small chance: promised and won | at most 10 points apart | 4% and 3% of 460 |
| Attacks with an even chance | at most 15 points apart | 49% and 47% of 68 |
| Attacks with a good chance | at most 10 points apart | 96% and 95% of 372 |
| Days of a battle against what was said | 0.8 to 1.25 | 0.99 |
| Landings of computer countries that reach the shore | 0.5 to 4 | 1.7 |
| Brigades that computer countries send home | 5 to 60 | 24 |
| Brigades lost to hunger | 0 | 0 |
| Wars by computer countries | 1 to 6 | 3.6 (1 to 6) |

| Value | What it does | When it is too high |
|---|---|---|
| `battle.luck` | how far a battle can go against the forecast | the chance means nothing |
| `battle.sides` | what an attack from more sides is worth | only surrounding counts |
| `battle.fort` | how much a fortress helps those in it | nobody can take a fortress |
| `armies.bold` | from which chance an army attacks by itself | armies stand still |
| `armies.guard.chance` | from which chance waiting brigades attack an enemy in the ring around them | enemies walk past them |
| `armies.sides.share` | which part of an army guards the front it leaves and the sides of its attack | the enemy walks into the land behind it |
| `armies.sides.reach` | how far from the attack its open sides are guarded, in steps | the enemy cuts it off |
| `armies.reserve.worn` | when a reserve relieves a brigade | the front changes all the time |
| `armies.home.start` | what speaks against sending brigades home | armies grow until the money is gone |
| `sea.beach.supply` | how far ships bring supply over a beach | nobody needs a port |
| `sea.wish.start` | what speaks against a landing | nobody comes over the sea |
| `sea.place.island` | how much worse a coast is with no road to the goal | landings only at the goal itself |

## Aid and government actions (3.3)

Until 3.2 aid was only money, and 200 days of it changed nothing on the front. Now aid to a country at war comes as weapons
(`economy.warAid`, changed in 5.7): `weapons` is the part that comes as weapons, the rest is money. Weapons go into the army's gear, and what does not fit waits up to `months` months.

| What | Target | Measured |
|---|---|---|
| What the aid of 2026 adds to the equipment of Ukraine | 5 to 15 points | 9.6 |
| Deficit of Ukraine after a year | 8 to 15% of GDP | 12.7 to 14.95 |

Government actions that changed a number by less than anybody could see are stronger (`politics2.js`, FAMACT). A country at peace with a big
hole in its budget cuts what its army has above its needs, by 18% of the difference a month.

Not reached yet: in one of the 22 games more than 800 hexes protest (974), nearly all of them in Finland after Russia took it (BUG-86). After the
long check the cut above went from 12 to 18% a month; four of the 22 games and the quick check ran again with it. In one earlier run
Türkiye was 11 points under the old game (limit 8) after a row of disasters.

## Goals and history (3.4)

Values: `goals.json` (steps, backing, bigger countries, the Gazette) and `stories.json`. Every decision is a list of causes with points; above 0 it happens or gets likely.
Measured 28 December 2026 with `balance.js`, 22 games of three years, all within the limits.

| What | Target | Measured |
|---|---|---|
| Wars by computer countries | 1 to 6 | 3.4 on average |
| Hexes that protest at once | at most 800 | 783 at most (974 in 3.3) |

| Value | What it does | When it is too high |
|---|---|---|
| `backing.war` | how much voters fear a goal that needs a war | nobody backs a claim |
| `change.more` | what a change of the ambition costs in the groups | the player never changes it |
| `unite.start` | what speaks against joining another country | no land ever joins by a vote |
| `unite.relations`, `unite.culture` | how friendship and one people count for it | small neighbours join in the first year |
| `found.share` | how much of the lands must be ours to found the country | one lost hex stops it |
| `homeRule.anger` | how much of the anger is left in a country taken as a whole | home rule changes nothing |
| `invest` | share of output the goal "Invest at home" asks for | the goal is out of reach |
| `stories.json` `chance.scale` | how rare a story card is | stories never get to their end |

## Parties, influence and spies (4.0)

Values: `influence.json`. Every decision is a list of causes with points; above 0 means yes.
Measured 29 December 2026 with `balance.js`, 22 games of three years: 3.5 wars by computer countries on average (3.4 in 3.4), at most 734 hexes in protest.
Two of the 22 games went outside a limit: one with 8 wars, when many countries joined against Russia after it took Latvia, and one in which the average stability of all countries was 4 points under the old game (BUG-87).

| Value | What it does | When it is too high |
|---|---|---|
| `month` | influence from trade, aid, loans, unions and parties; 0.6 a month is forgotten | everybody has friendly governments |
| `ask.start`, `friend.start` | what speaks against doing what another country wants | no wish is ever fulfilled |
| `party.grow`, `party.size` | votes a month for money, and how much harder each further vote is | every bought party wins |
| `party.found`, `party.heat` | how fast payments come out | no secret party lives for a year |
| `guard.start` | how much foreign money a country lets pass | nobody ever answers it |
| `loans.pledges.share` | what a port, a mine or a base earns for whoever runs it | nobody dares to borrow |
| `loans.borrow.start`, `loans.lend.start` | how careful both sides are | no loans |
| `secret.month`, `secret.net` | how fast a secret comes out, and what spies add | secret deals are useless |
| `unions.vote.start`, `steps.price` | how much each step frightens the members | unions stay at free trade |

## Trade (5.0)

Values: `trade.json`, and `coalition` in `rules.json`. Every decision is a list of causes with points; above 0 means yes.
Measured 29 December 2026 with `balance.js`, 22 games of three years: 4.2 wars by computer countries on average (3.5 in 4.0), and no war begun by a coalition out of strength alone (BUG-87).
18 games are within all limits. The other four are just outside one or two: 995 hexes in protest (limit 800) and 7 wars (limit 6) in one, stability 8.6 and 8.9 under the old game (limit 8), average stability 3.3 under it (limit 3) (BUG-88).
A game day costs about 30% more work than in 4.0, most of it on the first of the month, when all countries trade.

What a cut costs on the first day, in percent of output. It fades in about a year, because sellers and customers find others:

| Cut | Who is hit | Who does it |
|---|---|---|
| Norway sells Germany no energy | 1.0 | 2.2 |
| Russia sells Belarus no energy | 2.6 | 0.04 |
| Türkiye closes the Bosporus to Ukraine | 1.3 | 0 |

| Value | What it does | When it is too high |
|---|---|---|
| `market.world` | how much the rest of the world sells | nobody depends on anybody |
| `market.distance` | how much a long or dear way counts | everybody buys only from neighbours |
| `habit.step` | how fast lost sellers are replaced | an embargo is over in a month |
| `habit.energy.buyer`, `habit.strait` | what a lost seller or a closed strait costs | one closed tap ruins a country |
| `price` of a good | how much its price moves when Europe needs more from the world | prices jump up and down |
| `tariff.ai.start`, `weapon.start`, `strait.ai.start` | what speaks against tariffs, closing the tap or a strait | nobody ever does it |
| `lean.energy` | influence of a country that sells energy | the seller of gas rules its customers |
| `squeeze.loss` | how much a threatened loss counts | every threat works |
| `factory.cost`, `factory.gives` | price of a factory, and what it makes | factories are the only investment that pays |
| `ships.economy` | how many brigades the ships of a country can carry | small countries land anywhere |
| `coalition.start` | what speaks against a coalition striking first | coalitions never fight |

## The economy at home (5.1)

Values: `home.json`, and `cost` of each plan in `rules.json` (percent of output a year). Rules: `home.js`.
Measured 29 December 2026 with `balance.js`, 22 games of three years: 3.3 wars by computer countries on average (4.2 in 5.0), average stability of all countries 57.4 (58.7 in the game before release 1).
18 games are within all limits, as in 5.0. The other four are outside one to three (BUG-88): 9 wars (limit 6), 909 hexes in protest (limit 800) and average stability 3.6 under the old game (limit 3) in one, average stability 3.7, 3.2 and 5.3 under it in the others, and stability of Türkiye 9.3 under it (limit 8) in one.

| Value | What it does | When it is too high |
|---|---|---|
| `payers.*.groups` | mood of a group for each point more that a payer gives | nobody dares to raise a tax |
| `payers.*.growth`, `payers.*.leak` | growth and money lost for each point more | only workers can be taxed |
| `less` | how much a lower tax gives back, against what the same rise takes | low taxes pay for themselves |
| `tax.start`, `tax.deficit` | when a computer country asks for more | taxes only ever rise |
| `welfare.steps` | stability for each point of a cut: the first 3, the next 5, the rest | nobody can save money |
| `welfare.months`, `welfare.poor` | how fast poverty comes, and what it costs in stability and unrest | a small cut ends in a revolt |
| `rating.interest`, `rating.growth` | what a worse rating costs, against the first day | debt is a trap without a way out |
| `plans.stop`, `stop.programme` | price of stopping early, as a part of a year of the plan or of the rest of the programme | nobody corrects a mistake |
| `mercs.pay`, `mercs.leave` | from what pay on they leave, and how many | a small gap in the budget ends an army |
| `lines.*.gain`, `lines.*.cost` | what the towns gain for each dollar, and the price of 30 km on flat land | every country is full of railways |
| `lines.pipe.energy` | part of the need of the towns that a pipeline brings | pipelines end every energy problem |
| `move.rate` | how many people move for a better life elsewhere | half of Europe moves in ten years |
| `move.fade` | how fast people get used to how life is | a crisis is forgotten in months |
| `move.door`, `move.doors` | what closed or open borders do, and what the groups think | everybody closes the border |

## Research (5.2)

Values: `research.json`; the technologies themselves, with their field, level and cost, in `rules.json`. Rules: `research.js`.
Measured 29 December 2026 with `balance.js`, 22 games of three years: 3.5 wars by computer countries on average (3.3 in 5.1), average stability of all countries 57.8 (58.0 when 5.1 is counted the same way), no game with more than 6 wars.
A game day costs 3% more work than in 5.1 (`speed.js`); research itself takes about 1% of it.
16 games are within all limits. Six are outside one or two (BUG-88): average stability of all countries 3.1 to 4.9 under the old game (limit 3) in five, and 860 and 1521 hexes in protest (limit 800) in two. In the game with 1521, Russia fights Lithuania, Poland, Georgia and Ukraine one after another and its own people protest; which wars begin decides more than the values here.

| Value | What it does | When it is too high |
|---|---|---|
| `money.points`, `money.power` | research points for the money and scientists of a country; below 1, a big country gets less for each dollar | every country knows everything in ten years |
| `money.mood`, `money.sanctions` | how the mood of business changes what firms spend on research, and what sanctions take from it | sanctions end research |
| `spent.countries` | research spending on the first day, percent of output (World Bank) | the first day is wrong |
| `scientists.*` | where scientists come from (schools, universities, cities, open borders), and how fast they leave | small countries pass big ones |
| `months`, `price.*` | least time for each level, and how much cheaper it is when others know it or our army has used it | everybody has the same technologies |
| `free.*`, `world.*`, `tie.*` | how knowledge spreads by itself: from anybody, and more from neighbours, partners and allies | nobody needs to pay for research |
| `reach.*` | months until army and economy really use what we know | a new technology changes nothing for years |
| `practice.*` | cheaper research from fighting, plans and factories | only wars bring knowledge |
| `need.*` | what a computer country looks for: fear, war, energy, food, debts | everybody chooses the same |
| `fund.*` | when a computer country gives more or less money to research | research eats the budget |
| `deal.*`, `joint` | price and worth of teaching, licences and joint projects | knowledge is only ever bought |
| `steal` | what spies bring home, as a part of the cost | nobody does research, everybody steals |

`rating.wait` in `home.json` (BUG-88): how many days lenders wait after the war of a country that was attacked. Before 5.2 a small country went bankrupt in the middle of defending itself.

## No free money (5.6)

Values: `rules.json` (`diplomacy.deeds`, `diplomacy.deal`, `economy.projects`, `economy.bankrupt`, `spies.most`), `trade.json` (`deal`), `influence.json` (`loans`). Rules: `deals.js`, `loans.js` (`Stake`), `econ.js`.
Checked by `tests/r56_money.js`. Nothing may pay for itself without a risk or a wait: a programme pays back in 3 to 5 years, a mine or a university in at least 5.

| Value | What it does | When it is too high |
|---|---|---|
| `deal.claim`, `deal.claimStep` | what the end of a claim is worth. Only the strongest claim counts, never one in words alone or without a reason, and less from a weak country | claims are made to be sold |
| `deal.landLost`, `deal.landWon` | points for each percent of output that land earns, for who gives and who gets it. Land is not sold back for less than was paid | nobody ever sells land |
| `trade.json deal.flow`, `deal.most` | output a trade deal brings, as a part of what goes over the border, and its limit | a deal with a tiny country makes a rich one |
| `loans.give` | influence and relations for each percent of their output that they owe us, with limits for all loans together | many small loans buy a government |
| `loans.take.base` | how much of a debt an army base pays off, as a part of their output | a base is the best business |
| `projects.*.adds`, `projects.*.back` | output of a mine or a university, and the largest part of its price that comes back in a year | building in the capital is free money |
| `bankrupt.lend`, `bankrupt.most` | what a bankrupt state can still borrow a year, and how fast prices can rise because it prints the rest | bankruptcy has no price |
| `deeds.aid.sizes`, `aid.war`, `aid.full` | aid in peace as a part of what the receiver makes, aid in a war as a part of what the giver makes, and the aid that is felt in full | big countries are bought with small change |
| `deeds.invest.*` | buying companies abroad: size of a step, influence, the share owned that halves the next step, profit, limit for all countries together | rich countries own everybody |
| `deeds.invest.why` | why a government lets us buy more, or not | nobody lets us in |
| `spies.most` | what a computer country spends on one operation at most, as a part of its output | small countries ruin themselves with spies |

Prices for parties and spies follow the size of the other country: its price is that of a country of $300 bn times the root of (its output / 300).

## The army pays real prices and wages (5.7)

Checked by `tests/r57_army.js`. A price is what the thing costs in the world, not what the budget can bear.

| Value | What it sets | Too far when |
|---|---|---|
| `army.money.wage`, `output`, `rich` | a year of one soldier: a fixed part and a part of the output per person, up to a rich country's | wages alone eat the whole army budget in peace |
| `army.money.law`, `war` | conscripts cost less than volunteers, and pay in a war is higher | a call-up is free |
| `army.types.*.gear`, `pay` | price of a brigade's gear in billion dollars, and extra pay | an armoured brigade costs the same as infantry |
| `army.money.repair` | gear that wears out in a year, bought from the slider "Military gear" | no country in Europe can keep its army |
| `army.money.soviet`, `sovietGear` (country) | Soviet gear is cheaper, for countries that still use it | everybody buys it |
| `armedBy` (country) | the friend that keeps this army's gear for nothing | a tiny state can't exist for a month |
| `army.money.most` | wages take at most this part of all income | a state with no money fights for ever |
| `army.money.recruit` | how many brigades a country can train at once | an army of 100 brigades in one autumn |
| `army.money.mercs`, `ship`, `dealer` | mercenaries, transport by sea, the arms dealer | they are cheaper than soldiers |

## Real budgets and trade (5.8)

Checked by `tests/r58_budgets.js`. Deficits, debts and interest of the first day are those of the IMF for 2026, military budgets those of NATO and SIPRI.

| Value | What it sets | Too far when |
|---|---|---|
| `deficit` (country) | the balance on the first day; computer countries are used to it | half of Europe cuts welfare in the first year |
| `interest`, `interestPaid` (country) | what new debt costs today, and what the old debt costs on average; old debt is renewed over 8 years | a rise in rates is paid at once, or never |
| `energy.value` (trade) | the worth of all energy a country uses, as a part of its output; it is counted in full | an embargo on gas changes nothing |
| `toll`, `ways.across` (trade) | what countries on the way earn from trade, and how much of a trade can go around a closed way | passing goods is worth more than making them |
| fort and port `price` | in billion dollars, or as a part of a small country's output | a port costs more than the war |

`deeds.aid.war` is 0.15% of the giver's output a year. Europe really gives a little more to Ukraine.

## Starting armies and battles (5.12)

One rule for every country: brigades = soldiers x share / 4,000, share = 0.48 x (military money for each soldier / $131,000) ^ 0.25, at most 0.8 and never under
one brigade. Russia 145 (115 usual, 30 raised for the war), Ukraine 80 (24 usual, 56 raised), Türkiye 43, Germany 33, France 32. Nobody is favoured: the check of
these values is variety. In 64 games of two years without orders (`trial.js` of the design folder) Ukraine gains more than a tenth of its land in 13, Russia in 10, and in
41 both stay within a tenth; the war ends in the first year in 14, in the second in 25 and goes on in 25.

| Value | What it does | When it is too high |
|---|---|---|
| `army.size` | the rule above. `money` and `share` go together | every soldier stands in a brigade |
| `army.start.volunteers` | years of volunteers that wait on the first day, in a country without conscription | a rich country grows to 140 brigades in two years |
| `army.money.people` | people for each soldier in a brigade: they get wages, and since 5.12 a new brigade takes them all from those who may be called up | nobody can train |
| `battle.again` | what a brigade loses that is beaten again while it regroups | the same as destroyed |
| `battle.broken` | under this part of its men a beaten brigade is destroyed | armies melt in a month |
| `battle.org`, `battle.men` | what a day of battle costs. The last number: how much better odds spare the attackers | a strong attacker pays nothing |
| `battle.dig` | how fast and how far a brigade digs in | no front ever moves |
| `armies.enough.times` | how much stronger than its enemies a computer country wants to be | everybody arms without end |
| `armies.enough.friends` | what the armies of its friends count for | allies feel safe with no army |
| `armies.enough.part`, `most` | how fast a frightened country closes the gap in a month | an army overnight |
| `armies.enough.spare` | how far above its need an army is before brigades go home | nobody ever goes home |
| `armies.home.fresh` | how much a government dislikes sending home what it has just trained, for two years | armies only grow |

Long check (`balance.js`, 22 games of three years) against 5.8: wars by computer countries 4.9 on average (4.4), stability of all countries after three years 54.3 (56.2), hexes in
protest 724 (512). The war in Ukraine lasts longer, so the countries at war and next to one lose 3 to 15 points; those far away do not change. Limits not reached: average of all countries
within 3 points of release 1 in 20 games (13 in 5.8), protests over 800 hexes in 9 (3).

## Call-ups of reserves (5.15)

One rule for every country, the player too (`callup.js`). A wave is a fifth of the trained reserves, and not more than the officers can lead. It arrives over one to three
months, everybody reads of it, one runs at a time. It costs old gear, workers, wages and stability, and each further wave costs more. Who attacked pays three times the
stability of who was attacked. The men go back to the reserves when they are sent home. The check is variety: in 32 fresh games of two years without orders Ukraine gains
more than a tenth of its land in 5, Russia in 15, and in 12 both stay within a tenth; 24 wars end, on days 230 to 680.

| Value (`society.callUp`) | What it does | When it is too high |
|---|---|---|
| `share` | the part of the reserves in one wave | a whole nation in one press |
| `officers` | brigades that can be led: a start, and a part of the army | small armies grow without end |
| `days` | first and last arrival | a call-up comes after the war |
| `stability` | the start, more for each wave before, more for each hundredth of the people | nobody calls |
| `who` | the same for who was attacked, at peace, who attacks | attackers never call |
| `gear` | price against a new brigade: the first wave, more for each wave | the poor cannot defend themselves |
| `why` | the reasons of a computer country, in points | everybody calls |

`battle.dig` went down from 80% to 50% at most: with call-ups on both sides the front froze in 23 of 32 games.

Long check (`balance.js`, 22 games of three years) against 5.12: wars by computer countries 5.0 on average (4.9), stability of all countries after three years 54.8 (54.3), hexes in
protest 623 (724). Limits not reached: average of all countries within 3 points of release 1 in 19 games (20), protests over 800 hexes in 5 (9).

## A war that moves (5.16)

Checked by `tests/r516_war.js`. Never tune these on Türkiye against Greece alone: that front is only a few hexes wide. Germany against Czechia stands in Prague after about a month and has the whole country after four (5.12: 50 to 75 days, and more than seven months).

| Value | What it sets | Too far when |
|---|---|---|
| `armies.open.days` | days, times the size of a hex, to take land beside which no enemy brigade can fight | a country falls in a week |
| `armies.open.motor`, `quick` | from which speed a brigade counts as quick, and how much sooner it has such land | nobody trains infantry |
| `armies.open.stores` | beyond our supply a brigade goes on while it carries this much, of 10 | armies starve far ahead of their roads |
| `battle.low` | under these stores it gets weaker, day by day, down to `cutOff` | an army without food fights as usual |
| `armies.sides.come` | a side of an offensive is only guarded where an enemy brigade is this near | the side of an attack is open |
| `army.money.elite` | soldiers with full experience for one brigade of special forces | an army of special forces only |
| `armies.kinds` | which brigades a computer country trains: a base, more for open or rough land, more guns against tanks | all armies look the same |
| `talks.cease.terms` | days of silence before the other side names its terms | a peace the day after a ceasefire |

Measured on 16 games of two years against 5.15, without orders: wars between countries end after 120 days (median; 130), 17 of 62 go on at the end (30 of 79). Ukraine ends
between -47% and +62% of its land (-31% to +32%).

Long check (`balance.js`, 22 games of three years) against 5.15: wars by computer countries 4.3 on average (5.0), stability of all countries after three years 55.0 (54.8), hexes in
protest 770 (623). Brigades starve in 4 games, 4 in the worst one: armies go further ahead of their supply.

## Nothing for free, votes and friends are won (5.17)

Checked by `tests/r517_free.js`. The rule behind all of it: whoever gets something pays for it, and somebody answers.

| Value | What it sets | Too far when |
|---|---|---|
| `sides.help.warm` | points of relations that help for a goal brings at most, one a month while it is paid | help and stop on one day brings anything |
| `deal.warm`, `warmOnce`, `warmMost` | warmth for each point that the other side gains by a deal; the most at once; the most that is felt at a time, forgotten in a year | small gifts bring an alliance |
| `deal.customer`, `deal.fair` | points for a buyer who signs for years, and for goods against money: how strongly a price away from the market counts | both sides refuse the market price, or any price is taken |
| `Deal.needs` (1.15 times) | a country buys by contract at most what it buys abroad today | small countries take goods they cannot use |
| `deal.unsafe` | the share of energy from countries it dislikes above which a computer country looks for a contract. Being short of energy is the other reason | everybody signs with Norway, or nobody does |
| payments of a deal, profit from abroad | part of the budget every month (`Peace.abroad`): not a change of debt beside it | the budget on the screen and the debt do not fit |
| `deal.enough` | money, in percent of a year's output, above which more money says less and less | rich countries can buy anything |
| `deal.landPride`, `landCapital` | how much a country minds selling itself: grows with the square of the share, with all it sold in ten years | a third of a country is for sale, or no border hex is |
| `deal.sale` | what the seller's people and the neighbours do above `free` (a twentieth of the country) | nobody dares to trade land |
| `economy.goods` | goods for export: `stays` is the part of the growth that lasts, `used` how fast the rest wears off a month; `missed`, `anger`, `dear`: what is missing at home | exports to 50% without an angry group |
| `economy.worry` | the debt above what people are used to (`used` a month): anger of business and urban professionals, stability | stability above 60 until the day of the bankruptcy |
| `politics.campaigning` | what a month of campaigning wins: people who think alike are used up, voters tire, a rival answers from month `quiet` on | a small party always wins in three years, or a campaign brings nothing |
| `politics.newGovernment` | what the winners of a vote change in our budget. Taking it back within a year breaks a promise | a lost vote is free |
| `friend.won`, `ally` (influence) | influence that a paid vote brings; under these relations an alliance goes with the friend who wanted it | one paid vote makes a friend |
| `month.aidLevel`, `tradeLevel` | the influence that full aid, or a trade deal, holds | aid brings nothing, or an alliance alone |
| `loans.allLender` | all loans of a country together, share of its output | living from lending |

`unemployment` of each country: Eurostat, December 2025, for the EU, Norway, Iceland and Switzerland; for the others the newest number in the lists of national offices (2023 to 2025).

Measured, version 5.16 in brackets: 30 times help and stop: relations +0 (+60). Armenia sells at most about a tenth of itself (39 of 40 hexes for $46 bn). Three years of campaigns without a break: Social Democrats
in Croatia 25 to about 27 (68), British Greens 12 to about 20 (51). Paid votes abroad won: 23 of 39 (23 of 34), 0 of them a friend for a stranger (8). France without orders is bankrupt after 11 years (10), but business is angry
from the third year on and stability falls to 48 (60); saving 6 points in year 3 keeps it alive for more than 16 years.

Long check (`balance.js`, 22 games of three years) against 5.16: wars by computer countries 4.0 on average (4.3), stability of all countries after three years 54.6 (55.0), hexes in protest 527 (683).

## Europe answers (5.19)

Checked by `tests/r519_answer.js`. The rule behind all of it: whoever does something to another country meets an answer, and what a country wants moves with what happens to it.

| Value | What it sets | Too far when |
|---|---|---|
| `wars.friend`, `friendSize`, `friendsMost` | points against a war for each likely helper of the victim: 12 times its chance, full size from a third of the attacker, together at most 60; a daring leader counts a third less | a country with three strong friends is attacked every game, or nobody is ever attacked |
| `crisis.surprise.sure`, `needless` | from 4 to 1 a surprise brings nothing and the attacker warns first | more than one war in five begins without a warning (5.17: one in three) |
| `wars.lesson`, `lessonMost`, `lessonYears` | an attack that won no land counts 18 points against the next one, gone after 6 years | the same attack comes three times in five years |
| `wars.home` | the ambition counts between 0.4 and 1.3, by how many at home stand behind it | an election changes nothing |
| `wars.talks` | how often two governments settle a quarrel (3.5% a month, more when tired, calm or with a friend of both), for 4 years, 18 points | fewer than one war in three years |
| `wars.ownWars` | 115: who fights already seldom begins a second war | Russia attacks a Baltic country in every game |
| `start.disputeSpread` | the heat of each quarrel on day one differs by up to 35 | the same three wars open every game |
| `spies.sabotage` | one hit costs 0.4% of the output of the country for half a year, at most 15% of the region | six hits cost more than 1.5% of a year |
| `spies.watch`, `clue` | each hit in a year: 8 points less chance, 5 more risk. After 30 to 120 days the police finds the culprit: 15% and half of its counter-intelligence, 12 points more for each hit | sabotage is a free habit |
| `spies.coup` | 30%, more with an angrier army and in trouble, 15% to 65%, times the usual chance of an operation. The card shows the real number | the card and the result differ |
| `Events.PACE`, `REST` | causes make cards: the sum of what there is to decide sets how soon one comes, with 12 quiet days after each | a calm country gets more than one a month |

Measured: 12 games of three years without a player, wars 3.3 a game (4.4 in 5.17), surprise attacks 2 of 39 (17 of 53), ultimatums 4.5 a game (2.2). Azerbaijan attacks Armenia in 8 of 12 (11 of 12). Cards in three years: 18 to 32 (33 to 40).

## A collapse with a warning and an end (5.20)

Checked by `tests/r520_fall.js`. A state falls apart month by month and in sight, and every rising ends.

| Value | What it sets | Too far when |
|---|---|---|
| `bankrupt.months`, `back` | trust after a bankruptcy: 60 points, a month brings back 2 with a balanced budget, 1 with a usual deficit, half a point with a deficit above 4% | a bankruptcy is forgotten in two years, or never |
| `bankrupt.interest`, `output`, `jobs`, and the 15 points of stability | what a bankruptcy costs on the first day; all of it fades with the distrust. The rating climbs from D a step at a time | the rating jumps, or the country is as rich as before after a year |
| `rift.calm`, `grow`, `anger` | below stability 25 the angriest group organises: 13 points a month at stability 0 and anger 60, at 100 it takes up arms | a civil war comes less than three months after the first warning |
| `rift.votes`, `emergency`, `newGovernment` | voting people wait for the next vote (0.7), an emergency halves it, a new government takes 40 points | democracies never break, or break as often as strong rule |
| `rift.concede` | computer governments share power in time: 6%, 3% or 1% a month from 35 points on | every quarrel is settled, or none |
| `rift.war` | a civil war takes 10% to 35% of the land by the anger, one area around the home of the group, and 5% to 55% of the brigades by the anger of the army. Fewer than 8 hexes: no war, the power is shared | half of a country is gone in one night |
| `rift.spread` | for 200 days open land with unrest of 50 joins, 5% of the country a month | the rising takes everything without a fight |
| `truce` | no brigades left: the police comes back after 30 days. Nobody moves for 180 days: a people of its own or land out of reach becomes a state, two sides of one country share the power | risings go on for years, or every rising wins a state by waiting |
| `armies.rising` | the stronger side of a civil war attacks at 0.85 of the usual chance and keeps no brigade back | both sides stand still |

