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

## Not here yet

The values of battles come with 3.3, those of the economy with release 5.
