# Tests

These scripts play the game without a person and show what happens.
They are not part of the game. The game never loads them.

## What you need

- Node.js 22 for the `.js` scripts. No packages.
- Python 3 with `playwright`, and Google Chrome, for the `.py` scripts.
  Chrome is expected at `/usr/bin/google-chrome`. Set `CHROME` to use another path.

## How to run

Run from the project folder:

    node tests/full.js TUR 2
    python3 tests/flow.py

The scripts test the game in the folder above `tests/`. To test another copy, set `GAME_DIR`:

    GAME_DIR=/path/to/game node tests/full.js

Where a table shows `.` after the script name, that argument is the game folder. Use it instead of `GAME_DIR`.

Pictures go to `tests/out/shots/`. That folder is not saved in git.
Run the screen tests one after another. Some measure time, and a busy computer can make them fail.

## Pass or fail: read this first

- **9 scripts print `PASS` or `FAIL` for each check** (marked **checks** below). They still end with exit code 0
  when a check fails. So read the lines, or search the output for `FAIL`. The `errors` line at the end should be empty.
- **All other scripts only report.** They print numbers or save pictures, and a person must judge them.
- A crash ends with exit code 1. Exceptions: `world_t.js`, `pass_t.js` and `five_t.js` print `CRASH` and end with 0.

## Rules of the game (no screen, `node tests/...`)

| Script | What it does | Result |
|---|---|---|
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
| `perf2.js . FILES` | Typical and worst day. FILES is the list of game files with commas, in the order of `full.js` |
| `prof.sh . FILES` | The slowest functions |
| `size_t.js` | What makes a save big |
| `bat.py [folder] [port]` | Work for the phone in 6 second windows (battery) |
| `b11.py` | Time to draw each panel |

## Screen tests (`python3 tests/...`)

| Script | What it does | Result |
|---|---|---|
| `flow.py` | Start, clock, sound, cards, messages, new game, losing a country | **checks** (17) |
| `guide_t.py [portrait]` | The first-game guide, step by step | **checks** (14) |
| `port.py` | Phone held upright: touch, tabs, zoom | **checks** (6) |
| `pui_t.py [portrait]` | Asking for passage on the screen | **checks** (6) |
| `ui5_t.py [portrait]` | Training place, decision cards, claims, pact on the screen | **checks** (6, upright 7) |
| `sw_t.py` | Update of the website, and play without internet | report |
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

- No single command runs everything.
- No test compares a whole game with a stored result, so a small change in the balance is not noticed.
- Nothing tests a save on a different map.
- Chrome is not an iPhone. Speed and touch on a real phone are not tested here.
- The list of game files is written by hand in most `.js` tests. A new game file must be added to each.
