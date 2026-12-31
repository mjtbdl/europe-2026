# Build tools

These scripts make the map, the world data and the website files.
They are not part of the game. The game never loads them.

You need Python 3 with `numpy`, `shapely`, `pyproj` and `Pillow`.
Last checked with Python 3.13, numpy 2.5.3, shapely 2.2.0, pyproj 3.8.0 and Pillow 13.0.0.

## The scripts

| Script | Reads | Makes |
|---|---|---|
| `build_map.py [out folder] [game folder]` | `tools/data/`, `data/countries.json` | `map.json` (hexes, countries, regions, cities, brigades) and two small preview pictures |
| `build_world.py [map.json] [out folder] [game folder]` | a `map.json`, `data/countries.json`, `data/cultures.json` | `world.json` (what the hexes hold: cultures, resources, output, food, energy) |
| `release.sh` | the game in this project | The new name of the offline copy in `sw.js` (`sw.py`), then all quick checks and Safari's engine. It ends with READY, or says why not |
| `build_site.py WORKING_COPY [website folder]` | a working copy of the game | The website files, the phone app lines in `index.html`, and `sw.js` |

`build_map.py` and `build_world.py` write to `tools/out/`. That folder is not saved in git. They never write into the game.

**Careful: `build_site.py` overwrites the website files.** Without a second folder it writes into this project, and that is
the live website after a push. It runs no test. Try it on a copy first.

## What stays on the phone

- Everything the game keeps begins with `STORE` in `core.js` (`eu2026`). A new name must use `STORE`.
- `sw.js` keeps one offline copy of the game and deletes the older ones.
- `test/` is what is left of "Europe TEST", closed with version 1.1: a page that removes its data. `python3 tests/site_t.py` checks it.

## Make the map again

    python3 tools/build_map.py
    python3 tools/build_world.py tools/out/map.json

The facts of the countries stand in the data files of the game, see `design/data-files.md`. The tools read them there.
The result is equal to the game's `map.json` and `world.json`, byte for byte. The message `culture regions not found` always lists `Bender`, `KAZ x` and some places smaller than a hex.

Test, then copy the two files into the game by hand. A map with another size of hexes ends old saved games: the start screen says so and takes them off the phone.

The hexes are 30 km since version 2.0. `HEX=20` in front of the first command makes the map of version 1.
The rules are written in steps of 20 km (`army.step` in `data/rules.json`); `fitRules()` in `core.js` fits them to the hexes of the map: `STEP` is the size of a hex in steps.

## Source data in `data/`

| Files | Where from | Licence |
|---|---|---|
| `ne_10m_*.geojson.xz` (7 files) | Natural Earth, 1:10m, <https://www.naturalearthdata.com>, as GeoJSON. The release number was not written down | Public domain |
| `etopo1.jpg`, `bmng.jpg`, `shadedrelief.jpg` | Python package `basemap-data` 2.0.0, <https://pypi.org/project/basemap-data/> | MIT, see `LICENSE.basemap-data-images.txt` |

The `.xz` files are the original files, only compressed. To unpack one: `xz -dk FILE`.

The numbers of the countries stand in `data/countries.json`. GDP: IMF, estimates for 2026. Debt: IMF, 2025. Governments and parties: 20 December 2026.
Radical parties: The PopuList 4.0. Shares of cultures and sites of resources: in `build_world.py`. Many are estimates.

## `old/`

`dialog.js` is an early draft of the country page. The game uses the newer version in `ui2.js`. No tool reads the draft.

## Known gaps

- Hexes of 30 km cannot show some short borders: Croatia with Italy and Montenegro, Britain with Cyprus.
- The demilitarised zone is two hexes deep on any map.
- The list of game files stands only in `index.html`. The build and the tests read it there.
