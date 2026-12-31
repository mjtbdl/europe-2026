# Tests

These scripts play the game without a person and show what happens.
They are not part of the game. The game never loads them.

## What you need

- Node.js 22 for the `.js` scripts. No packages.
- Python 3 with `playwright`, and Google Chrome, for the `.py` scripts.
  Chrome is expected at `/usr/bin/google-chrome`. Set `CHROME` to use another path.

## One command for everything

    tests/check.sh quick [game folder]     after every change, about 4 minutes (8 with PLACE=1 or 2)
    tests/check.sh full  [game folder]     at the end of a package, about 25 minutes

The default folder is `/home/claude/dev/game`, the source of the next version. The command ends with code 0 when all passes
and with code 1 when something fails. The full output of each part is in `tests/out/check/`.

- **quick:** the ground (`base_t.js`), the data files (`data_t.js`), four saves (`saves_t.js`), the rule checks (76 older ones and all `r1_*.js` that say **checks** below), and opening the game in a browser (`open_t.py`). `r3_causes.js` holds the rules of 3.0: causes of wars, helpers, borders, incidents and claims. `r31_deals.js` holds those of 3.1: deals, favours, ultimatums, joint sanctions, Provoke, archives and the truth about 2025. `r32_peace.js` holds those of 3.2: ceasefire, prisoners, the peace table, new terms, occupied land and what a war leaves behind. `r33_fighting.js` holds those of 3.3: the chance to win and what battles really bring, armies and reserves, landings, plans with allies, brigades sent home, conscription, and aid as weapons. `r56_money.js` holds those of 5.6: no free money, loans, building, bankruptcy, and investing abroad. `r57_army.js` holds those of 5.7: wages, gear, recruiting, weapons from friends. `r58_budgets.js` holds those of 5.8: deficits, interest, energy, tolls and building prices. `r558_push.js` holds those of 5.5.8: armies that defend the land around them, the sides of an offensive, and the push to a line. `r34_goals.js` holds those of 3.4: the path of an ambition, parties behind a goal, goals on land, bigger countries, sides taken for the goals of others, stories, the Gazette and the history. `r40_influence.js` holds those of 4.0: influence, parties abroad, foreign money, loans, secret deals, unions and the place for spies. `r50_trade.js` holds those of 5.0: goods, factories, prices, the ways of trade, tariffs, embargoes, contracts, energy as a weapon, straits, ships, and coalitions that decide by reasons. `r51_home.js` holds those of 5.1: who pays the taxes, welfare and poverty, the credit rating, plans with a price, stopping early, unpaid mercenaries, railways and pipelines, births, deaths and moves, places we follow, and the list of our problems. `r52_research.js` holds those of 5.2: money and scientists, projects side by side, what countries know on the first day, how knowledge spreads and comes into use, licences, teaching, joint projects, practice, spies, drones and doctrines.
- **full:** quick, the screen tests, what the closed test version left on the phone (`site_t.py`), speed against the game before release 1, and the balance check.

Every part waits by itself for one of the two places for heavy work on the machine (`/tmp/heavy.lock1` and `2`, see `slot.sh`).
So do not put `flock` in front of `check.sh`. With `PLACE=2` in front it uses only the second place and leaves the first one to others.

**The balance check** (`balance.js`) plays 22 quiet games of three years: Türkiye with five game numbers, Germany, Greece and Estonia with
two, each once with the first and once with the last answer on every card. It compares them with the game before release 1. The results of
that game are kept in `baseline/balance.json`, so it does not run again. A line `OPEN` is a limit that the old game breaks too: it is still to
be reached and does not count as a fault. With `STRICT=1` it does.
The player gives no orders in these games. When a computer country attacks him, or the answer on a card starts a war, and he loses land, the
game is marked `APART`: his own stability is judged only for the years before that war. The limits for the world still count.
One game alone: `node tests/balance.js FOLDER TUR-7-last`. `OUT=FILE` keeps all numbers of a run: wars by choice, the war in Ukraine,
countries under sanctions. Without it they are in `out/balance_last.json`.

**The values** (`values_t.js`) play games without orders and print every war with its causes, and averages against the targets of `design/values.md`. It is a report, not part of `check.sh`.
**The offers of peace (5.8.1):** `r581_peace.py [upright] [shots FOLDER]`: rows, cards, Cancel, map, Adjust, Propose.

**The windows of 3.0 to 5.2:** `r3_screen.py [upright]`, `r31_screen.py [upright]`, `r32_screen.py [upright]`, `r33_screen.py [upright]`, `r34_screen.py [upright] [part]`, `r40_screen.py [upright] [part]`, `r50_screen.py [upright] [part]`, `r51_screen.py [upright] [part]`, `r52_screen.py [upright] [part]`, `r5511_sliders.py [upright]` for the Industry bar and the fixed list of every slider, and `r54_go.py [upright]` for the forward buttons: every way finds a real page, Back brings the same place.

**A new check for a rule** is a script `tests/<name>_t.js` that prints lines `PASS text` or `FAIL text`. Start it with `require('./lib.js')`:
it reads the list of game files from `index.html`, loads the game (`boot`), starts a game with a fixed number (`start('TUR', 2026)`)
and makes the script end with code 1 after a `FAIL`. `base_t.js` is a good example. Then add one line `part` to `check.sh`.

## How to run one script

Run from the project folder:

    node tests/full.js TUR 2
    python3 tests/flow.py

The scripts test the game in the folder above `tests/`. To test another copy, set `GAME_DIR`:

    GAME_DIR=/path/to/game node tests/full.js

Where a table shows `.` after the script name, that argument is the game folder. Use it instead of `GAME_DIR`.

Pictures go to `tests/out/shots/`. That folder is not saved in git. Every test plays game number 2026, and each screen test takes a free port.
Run the screen tests one after another. Some measure time, and a busy computer can make them fail.

## Pass or fail: read this first

- **The scripts marked "checks" below print `PASS` or `FAIL` for each check.** The `.js` scripts, `open_t.py` and `site_t.py` end with
  code 1 when a check fails. The other `.py` scripts still end with 0: `check.sh` reads their lines.
- **All other scripts only report.** They print numbers or save pictures, and a person must judge them.
- A crash ends with exit code 1.

## Rules of the game (no screen, `node tests/...`)

| Script | What it does | Result |
|---|---|---|
| `base_t.js [folder]` | Game files, random start, monthly fractions, losses that end, damage that heals, changes to old saves | **checks** (28) |
| `saves_t.js [folder] [days]` | The four saves in `saves/` (map of 30 km) load, nothing jumps, 60 days on. `SAVES=FOLDER`: other saves, for example those of a test version | **checks** (40) |
| `balance.js [folder] [name]` | Three quiet years in 22 games against the old game | **checks** |
| `r1_country.js [folder]` | Release 1, package 1a, rule by rule: programmes, plans, growth, integration, unrest, call-ups | **checks** (153) |
| `r1_war.js [folder] [part]` | Release 1, package 1b, rule by rule: supply, sea routes, retreat, will to fight | **checks** (51) |
| `r1_goals.js [folder] [part]` | Release 1, package 2 (Country): votes, goals, friendly governments, sanctions and blocs, cards that last a year, functions for a forecast, open cards made again. part: votes, hold, friends, sanctions, year, forecast, cards | **checks** (55) |
| `r1_politics.js [folder] [part]` | Release 1, package 2 (War) and the repairs of package 1: relations, sanctions, war preparation, the 2025 race, aims, sabotage | **checks** (68) |
| `r1_facts.js [folder] [part]` | Release 1, package 3 (Country): damage that heals, names and facts of 20 December 2026, caretaker governments, budget of Ukraine. part: damage, facts, hand, ukraine | **checks** (82) |
| `r1_news.js [folder] [part]` | Release 1, package 3 (War): limits of the news, sanctions that end, threats, pauses between wars, friendly government, war score | **checks** (33) |
| `r1_results.js [folder] [part]` | Release 1, package 4: forecasts against twin games, every card and button against its text. part: place, sliders, prog, project, local, cards, actions | **checks** (160) |
| `r1_reports.js [folder] [part]` | Release 1, package 5 (War): every report and result of the war files, and which messages speak about a single brigade | **checks** (56) |
| `r1_ends.js [folder] [part]` | Release 1, repairs of 25 December (War): the end of a war as a story, offers that fit together, who speaks for a side, countries that join on one day, lost places, votes abroad during a war, pacts with a country at war, promises of police and the emergency, steps of a claim | **checks** (44) |
| `r1_last.js [folder] [part]` | Release 1, the last repairs before the first game: whose name is on the card at the end of a war, helpers that go home, own brigades lost on one day, guarantees, claims in a peace, money for a party, works on occupied land | **checks** (38) |
| `r1_slow.js [folder] [part]` | Release 1, package 5 (Country): every report of slow work against the same game without the action, one window a week, equipment in total war, losses that heal, three years with Türkiye, Germany and Estonia. part: slides, programmes, plans, measures, research, help, votes, window, arms, heals, years. `SHOW=1` prints every report | **checks** (94) |
| `r1_offensive.js [folder] [country] [months] [brigades] [game numbers]` | A test offensive of the player | report |
| `r1_world.js [folder] [country] [days] [game numbers]` | How computer countries prepare their wars. A declaration that a truce stops is not counted | report |
| `joined_t.js FOLDER COUNTRY NUMBER YEARS [first or last] [enemy]` | A whole game: how long wars last, countries that collapse, size of the save, cards, windows with reports and messages a month in peace and in war. `BUSY=1`: the player also acts every six days | report |
| `same_t.js FOLDER COUNTRY NUMBER DAYS [war]` | Marks of the whole state every 10 days. Two versions with the same rules print the same lines | report |
| `make_saves.js FOLDER [name]` | Makes the four saves again, or one of them. Needed after a new map. `SAVES=FOLDER` writes them there: the same four with a test version as the game | report |
| `oldyear_t.js FOLDER [name] [days]` | An old save plays a year: work that was under way, every report, message and card that comes | report |
| `peace_t.js` | Peace deals, moved capitals, truces, reparations | **checks** (23) |
| `review_t.js` | Faults that were repaired earlier: second game, joint attacks, ports, losing everything | **checks** (17) |
| `pass_t.js` | Passage through other countries, help between allies | **checks** (23) |
| `five_t.js` | Training places, brigade prices, group opinions, reasons for war, coalitions. Add any word (`short`) to skip the slow part | **checks** (13) |
| `full.js [country] [years]` | Plays some years, prints the state of big countries, saves and loads | report |
| `world_t.js . [years] [country] [seed]` | Long run: wars, rebels, errors, broken numbers. Good result: `errors 0` and `not finite: none` | report |
| `quiet.js [country] [years]` | Is the world too calm or too wild? Tension, wars, key events | report |
| `claims_t.js` | Claims, breakaway regions, local measures | report |
| `oldsave.js` | A save without newer parts still loads and runs | report |
| `heal_t.js make . FILE COUNTRY YEARS`, then `heal_t.js load . FILE` | Makes a save, then loads it and plays 200 days | report |
| `legacy_t.js` | Capital repair when an older save loads | report |
| `ally_t.js` | An ally asks for help and gives a reason for war | report |
| `zoc_t.js` | Taking a hex with enemies next door | report |
| `names_t.js` | Names of people and party leaders. Loads an older file list (without peace, nation, passage), still works | report |
| `feel.js [country] [days]` | Messages and cards that a player gets, and player actions | report |

## War balance (no screen)

| Script | What it does |
|---|---|
| `ru_t.js . [seed]` | War in Ukraine for two years, and who stands on whose land |
| `many.sh . OUTFILE SEEDS...` | Runs `ru_t.js` for many seeds |
| `destroy_t.js`, `retreat_t.js` | How brigades are lost or retreat in one year |
| `chase_t.js` | An attack on Armenia: does the army move and take land? |

## Speed and size

| Script | What it does |
|---|---|
| `perf_t.js` | Time for a game day, and which monthly part is slow |
| `speed.js FOLDER OLD_FOLDER [limit]` | The average day of two versions, played in turns. Take both places for heavy work first |
| `perf2.js FOLDER` | Typical and worst day |
| `prof.sh FOLDER` | The slowest functions |
| `size_t.js` | What makes a save big |
| `bat.py [folder] [port]` | Work for the phone in 6 second windows (battery) |
| `b11.py` | Time to draw each panel |

## Screen tests (`python3 tests/...`)

| Script | What it does | Result |
|---|---|---|
| `open_t.py` | Opens the game, plays a month, all panels and map modes, save and load | **checks** (11) |
| `site_t.py` | A phone with version 1.0 and Europe TEST gets the update: the test data goes, the real save stays, no internet. Prints the sizes | **checks** (13) |
| `flow.py` | Start, clock, sound, cards, messages, new game, losing a country | **checks** (17) |
| `r1_screen.py [upright] [only NAME]` | Release 1, package 1c: top bar, double taps, cards during a drag, fog, failed save, boxes, will to fight | **checks** (84, upright 83) |
| `r1_screen2.py [upright] [only NAME ...]` | Release 1, package 2 on the screen: giving up, fog, the question before sailing, a reason on every grey button, "Why?", war warnings, open cards in the save, goals, signs. names: giveup fog sail reasons why warn cards goals signs | **checks** (85) |
| `r1_results_ui.py [upright] [list] [only NAME ...]` | Release 1, packages 3 to 5 on the screen: presses every action by its button and reads its slip, all choices of the event cards, the nine sliders, the place of the slip, taps, reports, the Journal. `list` writes `out/r3_list.json`. `fast`: how long slips and messages stay at each speed. names: actions country local cards orders sliders fast place taps journal report | **checks** (171, upright 171) |
| `guide_t.py [portrait]` | The first-game guide, step by step | **checks** (14) |
| `port.py` | Phone held upright: touch, tabs, zoom | **checks** (6) |
| `pui_t.py [portrait]` | Asking for passage on the screen | **checks** (6) |
| `ui5_t.py [portrait]` | Training place, decision cards, claims, pact on the screen | **checks** (6, upright 7) |
| `sw_t.py` | Update of the website, and play without internet | report |
| `cities_t.js` | New names for cities, and a day in parts against a whole day | checks |
| `finish_t.py` | The screen of 2.3: taxes, price of a war, blocs, card of brigades, names. Add `upright` | checks |
| `up_t.py` | Update from an older version (commit `0bd5ec3`) with a saved game. Needs the full git history | report |
| `sv_t.py` | Leaving the page right after saving | report |
| `b6.py` | Offline start | report |
| `b7.py` | Tap on a country name, close by tapping outside | report |
| `b12.py` | Swipe in a panel, wide and upright | report |
| `b13.py` | Select brigades with a box and give an order | report |
| `b16.py`, `b17.py` | Peace preview and peace deal on the map. Add any word for upright | report |
| `b5.py`, `b8.py`, `b9.py`, `b14.py`, `b15.py`, `shots.py FOLDER` | Pictures of panels, maps, battles and routes | pictures |

## `old/`

These scripts no longer work, or were made to find one fault. They are kept only for reference.

- Old file list, stop at the start: `simtest.js`, `dbg.js`, `dbg2.js`, `ruua.js`, `ua.js`, `perf_old.js`
- The screen changed after they were written: `b3.py`, `b4.py`, `browser.py`, `browser2.py`, `quick.py`, `lab_t.py`, `day0_t.py`
- Needs an old copy of the site in `/tmp/oldsite`: `b10.py`
- Made for one search, still run: `nan_t.js`, `init_t.js`, `inp_t.js`, `rank_t.js`, `ru2_t.js`

`day0_t.py` is worth repairing: it opens every page of every country on day one. It waits for a second button that is
no longer there. With `#mbox .opt` in place of `#mbox .opt:nth-of-type(2)` it ran without a problem.

## Known gaps

- Nothing tests a save on a different map.
- Chrome is not an iPhone. Speed and touch on a real phone are not tested here.
