# The data files

Countries, peoples, rules and the first day stand in four files in `data/`, not in the code. `data.js` reads them when the game opens.
`node tests/data_t.js` finds names that do not exist, and plays 90 days with a new country made of data alone.

| File | What it holds |
|---|---|
| `data/countries.json` | One entry for each country, by its three letters |
| `data/cultures.json` | Peoples: name, family, religion, their country, and the names of their people |
| `data/goals.json` | Goals (3.4): the steps of an ambition, what parties think of it, bigger countries and what they need, the Gazette and the answers to news |
| `data/influence.json` | Influence (4.0): the steps and the wishes, parties abroad, answers to foreign money, loans, secret deals, the steps of a union |
| `data/trade.json` | Trade (5.0): the goods and what they are made from, prices, the market, ways and straits, tariffs, embargoes, threats, ships, factories and what each country is known for |
| `data/home.json` | The economy at home (5.1): who pays the taxes, welfare and poverty, the credit rating, the price of plans and of stopping, mercenaries, railways and pipelines, migration, places we follow, and births, deaths and moves of every country until 2056 (United Nations, World Population Prospects 2024, medium variant, by way of datahub.io/core/world-population-prospects) |
| `data/research.json` | Research (5.2): money and scientists, spending on the first day (World Bank), what each country knows at the start, how knowledge spreads, what computer countries look for, prices of teaching, licences and joint projects |
| `data/stories.json` | Linked stories after the EU and NATO (3.4): cards with their needs, their causes and what each choice does |
| `data/rules.json` | Numbers and texts of the rules: brigades, terrain, supply, plans, technologies, parties, regimes, spies |
| `data/start.json` | The first day: date, wars, aid, sanctions, alliances, relations, disputes, the sabotage of 2025 |

Two files hold what depends on the hexes. The tools in `tools/` make them from the files above:

- `map.json`: hexes, regions, towns, brigades, and for each country its capital and number of hexes
- `world.json`: what each hex holds (culture, resources, output, food, energy), and for each country its needs of energy and food

**Other hexes, same countries:** a new size of hexes changes only `map.json` and `world.json`. The four data files stay as they are.

## A country

Optional parts can be left out. What then counts stands in `rules.json`, `countryDefaults`.

| Word | Meaning |
|---|---|
| `name`, `story` | Its name, and the sentence on the start screen |
| `colour`, `mapColour` | Bright colour for the Culture map; quiet colour on the map. Neighbours need different ones |
| `population`, `soldiers`, `reserves` | On the first day. The map tool makes the brigades from the soldiers, by one rule for all (`army.size` in `rules.json`). `reserves` are the trained men who can be called up (`society.callUp`) |
| `militaryMoney` | Optional. Real military spending in billion dollars, for that rule only, when `economy.military` leaves a part out |
| `culture`, `faith` | `culture` is a name from `cultures.json` |
| `economy` | `gdp` in billion dollars. `debt`, `revenue`, `military`, `education`, `deficit`, `tourism` in percent of GDP. `growth`, `inflation`, `interest`, `unemployment` in percent. `interest` is what new debt costs, `interestPaid` (optional) what the old debt costs on average. `ownEnergy`, `ownFood`: share of its need that it makes itself (1 = all) |
| `government` | `type`: `dem`, `hyb` or `aut`. `election`: year and month, `none`, or `war` (after the war). `term`: years. Optional: `crown`, `monarchists` (0 to 1), `note`, `handover` |
| `parties` | `family` is a key of `politics.families` in `rules.json`. `support` adds up to 100. One party `leads`, the governing ones have `governs`. An empty `leader` means: not known, the game shows no name. Without `leader`, the leading party gets the head of government. `radical`: `left` or `right` |
| `society` | Optional: `stability`, `warSupport`, `conscription` (0 to 3) |
| `atWar` | Only for a country at war on the first day: `will`, `exhaustion`, `strength` of its brigades, `soldiersBefore` the war: what of its army is usual |
| `caution` | Optional. A higher number attacks only with better odds |
| `brokeFrom` | The country it broke away from |
| `ambition` | Optional. `kind`: `restore`, `dominate`, `kin`, `land`, `take`, `hold`, `free`, `bloc` or `economy`, with `countries` or `regions` |
| `history` | Optional. Land that was its own in the past: `[[country, region, fact], ...]`. It can claim it for that reason. The fact is one true sentence with a date: historians find it in the archives |
| `sovietGear` | Optional. This army still uses Soviet gear, which is cheaper |
| `armedBy` | Optional. The code of the country that keeps this army's gear for nothing |
| `natoGear` | Optional. The share of its army's gear that came with NATO and is missing on the first day |
| `is` | What is true for it: `exEU`, `exNATO`, `euSeat` (it had offices of the EU), `euro`, `euFunds`, `earthquake`, `flood`, `wildfire`, `drought`, `mediterranean`, `tourism`, `farming`, `cars`, `pensions`, `workersAbroad`, `energySeller`, `nuclear`, `blackSea`, `straits` |
| `flag` | Shapes on a field of 30 by 20: `["r", x, y, width, height, colour]`, `["p", path, colour]`, `["l", path, colour, width]` |

## Relations on the first day

`start.json`, `relations`: every pair starts with `usual`, plus the number in `both` when both countries have that word in `is`.
A pair in `pairs` has its own number instead. So a new country needs only the pairs that are special.

## Wars, disputes and incidents

`start.json`: a war has `why`, a list of texts for the window "Why?". A dispute has `lines`, the news about it, and `by`: for each line, the letters of the country that did it.

`rules.json`, `diplomacy`: `wars` (points for and against a war), `helpers` (who joins), `trust` (what a broken word costs), `watch` (when an army at a border worries
the neighbour), `claimKinds`, `incidents` (what one country can do to another: `size` 1 to 3, `where`, and what it costs the victim) and `incidentReason`.
Since 3.1: `deal` (what a thing in a deal is worth, and what holds a deal together), `favours` (what help earns and what a call costs), `crisis` (how a threat is weighed,
`surprise`: the price of a war without a warning), `joint` (who joins sanctions), `provoke`, `archives` and `truth` (the court and the silence about 2025).
What they should lead to stands in `values.md`. The code is `causes.js`, `deals.js` and `pressure.js`.

`stories.json`: a story has `who` (a word from `is`) and `cards`. A card comes when all its `needs` are true and the points of its `why` add up to more than 0; more points
bring it sooner. A need or a cause can ask for an earlier choice: `["did", "euro", "keep"]`. `after` counts the days since that choice. What a choice does stands in `does`;
the words it knows are in `paths.js` (Gift) and `stories.js` (Does). `partner` picks the friendliest country with that word, written as `{who}` in the text.

`goals.json`: `unions` are the bigger countries of history: `needs` is a list of groups, and one country of each group has to be ours. `then` gives the next, bigger ambition.

`influence.json`: `steps` is the ladder (`from`: the influence it needs), `asks` the wishes (`step`, `cost`), `loans.pledges` what a pledge is worth (`share` of the output of its hex), `unions.steps` the five steps with the output of each. The code is `influence.js`, `loans.js` and `unions.js`.

## Add a country

1. Write its entry in `countries.json`. The order of the file is the number of the country on the map: add new ones at the end.
2. Add its people to `cultures.json` if they are new, also at the end, and its special pairs to `start.json`.
3. Make the map again, see `tools/README.md`. `build_map.py` finds the borders by the three letters.
4. Run `node tests/data_t.js`.

Saved games fit only the list of countries and the hexes they began with.

## Short words in rules.json

`n` name, `d` text, `g` what the eight groups think of it (order: `society.groups`), `fx` effects of a technology (words: `techEffects`).
Brigades: `atk` attack, `def` defence, `spd` speed, `org` organisation, `sup` supply, `gear` price of its gear in billion dollars, `pay` extra pay of its men, `s` short name.
`terrain` keeps its order, because the hexes name it by number.

## Still in the code

What an event card, a national plan, a mission or a bonus action *does* is code. So are the four cards about one place (Cyprus, Transnistria, Scotland, Catalonia). A text in `rules.json` that names an effect does not change it.

## The names on the map

`data/mapnames.json` holds the names of seas, regions, islands, mountains and single peaks. It knows nothing about hexes, so it fits every size.

| Word | Meaning |
|---|---|
| `name` | In English. No name is also a country or a town of the game |
| `level` | How important it is: 1 the whole of Europe, 2 a large part of it, 3 a country, 4 near |
| `x`, `y` | The middle of the name, in km to the right and down from the middle of the first hex. The same numbers as `hx()` and `hy()` in `core.js` |
| `angle` | Optional. Turn of the name in degrees, clockwise |
| `length` | How long the place is along the name, in km. A longer name does not fit inside. Peaks have none |

- **When a name is shown:** `marks.js`, `seas()` and `geoNames()`. A name must fit inside its place, and it comes after the names of countries and towns. Regions stay inside one country.
- **Add a name:** write a line by hand, or add it to a list in `tools/build_mapnames.py` and run it. `tools/data/seas.json` holds the places of the first 16 seas.
- **Check:** `node tests/mapnames_t.js [GAME_FOLDER] [FILE]`

## Names of cities we take

`data/citynames.json` holds what the peoples of Europe call each other's cities: `"tr": { "Thessaloniki": "Selanik" }`. The first word is the `names` of a culture in `cultures.json`, the second the name of the town in `map.json`.

- `sameAs`: a language that uses the names of another one.
- Two towns with one name: write the country behind it, `"Brest BLR"`.
- At most 24 letters. A city without an entry can still get a name that the player writes.
- **Check:** `node tests/cities_t.js [GAME_FOLDER]`

Source: Natural Earth 1:10m (public domain): marine areas, regions, elevation points and provinces. Regions such as Silesia are put together
from today's provinces, so their borders are rough. Places missing there are set by hand, in `BY_HAND` in the tool.

The sources stand in `tools/data/`: `ne_10m_geography_marine_polys.geojson.xz` and `ne_10m_geography_regions_elevation_points.geojson.xz`.

`trade.json`: a good has `value` (worth of one unit in $bn), `land` and `sea` (how dear it is to bring), `from` (what a dollar of it needs), `mix` (the part that is bought abroad anyway). `ways` has the length of the ways, `straits` the towns beside each strait and the two seas that it joins; whoever holds a town in `at` holds the strait. `industry` is the share of output that comes from factories, `skill` what a country is known for. The code is `trade.js`, `ways.js` and `tradewar.js`, the screens `ui11.js`.
