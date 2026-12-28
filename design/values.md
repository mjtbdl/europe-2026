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

## Not here yet

The values of peace come with 3.2, those of battles with 3.3, those of the economy with release 5.
