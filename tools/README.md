# Build tools

These scripts make the map, the world data and the website files.
They are not part of the game. The game never loads them.

You need Python 3 with `numpy`, `shapely`, `pyproj` and `Pillow`.
Last checked with Python 3.13, numpy 2.5.3, shapely 2.2.0, pyproj 3.8.0 and Pillow 13.0.0.

## The scripts

| Script | Reads | Makes |
|---|---|---|
| `build_map.py [out folder]` | `tools/data/` | `map.json` (hexes, countries, regions, cities, brigades) and two small preview pictures |
| `build_world.py [map.json] [out folder]` | a `map.json` | `world.json` (economy, politics, cultures, relations) |
| `facts_world.py [world.json]` | a `world.json` | The same file with the governments, parties, shares and election dates of 20 December 2026 |
| `build_site.py WORKING_COPY [website folder]` | a working copy of the game | The website files, the phone app lines in `index.html`, and `sw.js` |
| `build_site.py --test [WORKING_COPY]` | the source of the next version | The test version "Europe TEST" in `test/` |
| `test_icons.py` | the icons of the game | `test_icons/`: the same with an orange edge |

`build_map.py` and `build_world.py` write to `tools/out/`. That folder is not saved in git. They never write into the game.

**Careful: `build_site.py` overwrites the website files.** Without a second folder it writes into this project, and that is
the live website after a push. It runs no test. Try it on a copy first.

## The test version

`python3 tools/build_site.py --test` builds the next version from `/home/claude/dev/game` into `test/`. It never touches the root of the project.
The real game and the test live at the same address and share the storage of the browser, so the test gets its own names:

- Everything the game keeps on the phone begins with `STORE` in `core.js`: `eu2026` in the real game, `eu2026-test` in the test.
  A new name must use `STORE`. The build stops when a file does not.
- Offline copies begin with `eu2026-test-`. Each of the two deletes only its own old copies. The live version of December 2026 does not know
  this rule yet: until the next live version, a live update may delete the offline copy of the test. That is harmless.

`python3 tests/site_t.py` checks all of this in a browser.

## Make the map again

    python3 tools/build_map.py
    python3 tools/build_world.py tools/out/map.json
    python3 tools/facts_world.py tools/out/world.json

**Do not forget the third line.** `build_world.py` still has the parties and governments of before. `facts_world.py` changes only the
politics of the countries it names. A second run changes nothing. `node tests/r1_facts.js` finds it when the line was left out.

Then correct the region name (see below), test, and copy the two files into the game by hand.

A new map with other hexes does not fit old saved games, and the game does not warn about it.

## The region name that was corrected by hand

The source data writes "Repuplika Srpska". In the game's `map.json` this was corrected by hand to "Republika Srpska".
The tools still use the old spelling:

- `build_map.py` makes a map with the wrong spelling. Everything else is equal to the game's `map.json`.
- `build_world.py` looks for the wrong spelling (in its list of culture regions).
  - On a fresh map from `build_map.py` it finds the region. After `facts_world.py` the result is equal to the game's `world.json`.
  - On the game's own corrected `map.json` it does **not** find it. The region then gets the wrong culture, and the
    result is **not** equal to the game's `world.json`.

So make `world.json` first, and correct the name in `map.json` after that.
The message `culture regions not found` always lists `Bender` and `KAZ x`. If it also lists `Repuplika Srpska`, the result is wrong.

## Source data in `data/`

| Files | Where from | Licence |
|---|---|---|
| `ne_10m_*.geojson.xz` (7 files) | Natural Earth, 1:10m, <https://www.naturalearthdata.com>, as GeoJSON. The release number was not written down | Public domain |
| `etopo1.jpg`, `bmng.jpg`, `shadedrelief.jpg` | Python package `basemap-data` 2.0.0, <https://pypi.org/project/basemap-data/> | MIT, see `LICENSE.basemap-data-images.txt` |

The `.xz` files are the original files, only compressed. To unpack one: `xz -dk FILE`.

The numbers in `build_world.py` (economy, governments, parties, cultures) are written in the script itself.
Its first lines name the sources. Many are estimates.

## `old/`

`dialog.js` is an early draft of the country page. The game uses the newer version in `ui2.js`. No tool reads the draft.

## Known gaps

- Hex size is one number in `build_map.py`, but other rules there were chosen for 20 km hexes (district size, ports, terrain).
- The list of game files stands only in `index.html`. The build and the tests read it there.
