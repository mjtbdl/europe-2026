# Release 1, screens and signs by the UI/UX Designer (24 Dec 2026)

Covers the LOOK of UI-9 and MAP-12, and BUG-12, 58, 59, 60, 61, 62, 63.
Which words, numbers and dates: lead_designer.md. How and where they appear: this file.
All sizes are CSS pixels at 844x390 with safe areas 47 left, 47 right, 21 bottom.
Pictures: /home/claude/team/release1/pictures/ . They come from a changed copy of the game (lab_ui, a drawing, not final code). The numbers of the Business deal come from the game itself. The tax forecast uses the formulas of the monthly step, and its "Stability" uses the change of -1.7 measured by the Lead Designer. The letters in the pictures are Roboto as a stand-in, because the game's Barlow font cannot be loaded here.

---

# 1. UI-9: where the result of an action appears

## 1.1 The idea: results on the left, windows on the right

**R1. One place.** Every result is a small slip at the top left, under the top bar: x 53, y 46, width 254, height 85 to 180. It never moves.
**R2. Windows open on the right.** So the slip is always in sight, and your thumb on the right never covers it.
- Panels (Military, Economy and so on) and the peace builder: as today, x 421 to 791.
- Country page, local measures and decision cards: today 560 wide in the middle (142 to 702). New: x 315 to 791, 476 wide, y 12 to 369. The dark background stays. The slip lies above it.
- The card of a hex or of brigades stays at the bottom left. While a slip is open, the card starts below the slip and scrolls inside. It keeps at least 120 px. In that case no folded slips are shown (R8).
- First-game guide: when it stands on the left (a panel is open), the slip stands directly below it. This is the only exception.
**R3. One column for everything.** Messages (UI.notify) use the same column, below the slips, with their present look. Today they jump between the middle and the left.

Code: new element #res in index.html (position fixed, z-index 12, above #modal 9). #modal: justify-content flex-end. #mbox: max-width 476. #toasts: same left edge and width, below #res.

## 1.2 What a slip looks like (picture result_line_A)

| Part | Look |
| --- | --- |
| Slip | background #0f161e, not transparent, corner 11, thin light edge, shadow |
| Title | name of the action, 16 px bold condensed, with the icon of its page or its map sign (16 px, gold) |
| Row, 25 px high | mark 17 px, name 14 px, "from" 16 px grey, "to" 13 px, new number 20 px bold |
| Time heading | clock icon and "by 1 Feb 2027, about", 13 px, followed by a dashed line |
| Sentence, if needed | 13 px, at most 3 lines ("Nothing changed: ...", "As expected.") |
| Rest | "and 2 more", 13 px |
| Time left | gold line at the bottom, 2 px, that gets shorter |

- The words always follow the form "Stability 48 to 52". Not an arrow, not "+4". The Lead Designer writes "→" in his tables: on the screen it is "to".
- One payment has no "from": "Cost $0.66 bn".
- At most 3 numbers, sliders 4. The order comes from his rule U4.
- Short names, so that a row fits in 254 px: Army, Business, Workers, Farmers, Religious, Nationalists, Urban, Minorities. If a row is still too wide, the name gets "...", never the number.

**Good, bad, neutral.** The shape says it first, the colour second:

| Meaning | Mark | New number |
| --- | --- | --- |
| Good for you | round, with a tick, #5fd675 | #8ee79b |
| Bad for you | triangle, with "!", #ff8a4c | #ffab80 |
| Neutral (cost, a choice) | empty ring, with a dash, #aeb9c5 | white |

Good and bad follow the meaning, not the direction: "Unrest 39 to 31" is good. The table U2 needs one column "up is good" (yes for all but unrest, exhaustion, tension, inflation, unemployment and debt).

**The top bar joins in.** If stability, budget, men or brigades changed, that number in the top bar is light gold (#ffd98a) while the slip is open.

## 1.3 How long, and several at once

- **R4.** A slip stays 5 seconds plus 1 second for each row (3 rows: 8 seconds). Real time, also while the game is paused. It does not count down while a finger is on it or while a decision card is open.
- **R5.** Tap: opens the Journal at this result. Swipe left: gone. Both have the full slip as touch area.
- **R6.** The same action within 3 seconds changes the open slip, no second one (his U11). The first "from" stays.
- **R7.** A new result comes on top and is open. The one before folds to one line of 28 px: mark, title, first number.
- **R8.** At most 1 open and 2 folded. Older ones go to the Journal only. The Journal tab then shows a small gold dot until you open it.
- **R9.** Results of your own tap come first. A report of a finished work waits until your last slip is at least 3 seconds old. After a choice on a card, the next waiting card comes when the slip has been open for 3 seconds (today 0.18 seconds).
- **R10.** Sound: the tones of today, good or bad after the first row. No new sounds.
- With "less movement" set on the phone, the slip appears without sliding in.

## 1.4 Slow actions (picture result_slow)

- **R11. Now.** The slip shows what changed at once. Below the clock heading it shows what is expected, and when. Dashed always means "not yet": the dashed line in the slip, the dashed edge of a forecast, the dashed edge of a building site on the map.
- **R12. While it runs.** The small button at the top right with the days left stays as today (ui.js drawTray). A tap opens the Journal at this work.
- **R13. Later.** The report is a slip in the same place: "Fort at Edirne is ready", "Defence there ×1.0 to ×1.4", and one sentence that compares: "As expected." or "We expected about -16. Other things: -3." The game does not stop for it. A tap on a report with a place goes to the place. A second small text button "Journal" (44 high touch area) is on such slips.
- **R14.** At the same moment the sign on the map lights up (2.5).

## 1.5 Find it again

Journal, first section "Under way", then "Results", then the rest (his U12). A row looks like a folded slip with date and up to 6 numbers in the same form and marks. The section buttons at the top of the Journal get "Results" as the second button.

## 1.6 Sliders with a live forecast (picture tax_forecast)

- **R15.** While the finger moves, the slip at the top left shows the forecast. Dashed edge, word "forecast" at the right of the title. First "from 1 Feb 2027": the budget. Then "in a year, about": up to 3 numbers. It changes at most 10 times a second.
- **R16.** The slider row itself shows "Taxes 30% to 36%" and a white line at the old value. Both stay until the page closes, so you can go back.
- **R17.** Finger up: the change is set. The edge becomes solid, "forecast" becomes "set". The slip stays 8 seconds.
- **R18.** The knob is 26 px, the touch area 44 px high (today 16). The slider moves only if the finger starts within 22 px of the knob, or moves sideways first by 8 px. Then the page does not scroll. If the finger moves up or down first, the page scrolls and the value stays. (Today a scroll that starts on the tax slider changed taxes from 30 to 35: review of the UI Programmer.)
- **R19.** Nothing in the panel moves while you drag: no row grows, no line is added.
- Difference to S1 and S4 of the Lead Designer: he puts the line under the slider. I put it in the slip, because there it is not under the thumb and nothing has to move. His numbers and his rules stay the same.
- All 9 sliders work like this. The production sliders always show all three shares.

## 1.7 A or B

| | A: slip, top left (recommended) | B: foot of the open window, bottom right |
| --- | --- | --- |
| Picture | result_line_A | result_line_B |
| Distance from the finger | the other half of the screen | very near |
| Under the thumb | never | often, because the right thumb lies there |
| Room | 3 to 4 numbers, one below the other | 2 numbers side by side, the rest does not fit |
| Covers | a corner of the map | 64 of 232 px of the list you are reading |
| Without a window | same place | same place, but over an empty map corner |
| Price | country page and cards move to the right and get 15% narrower | nothing else changes |

I recommend A. The thumb does not cover it, and the forecast of a slider needs the room.

## 1.8 Tests for UI-9, the look

1. For each of the 47 kinds, all sliders and 10 cards: getBoundingClientRect of the slip starts at x 53, y 46 (guide off). No overlap with #panel, #deal, #mbox or #card.
2. No text in a slip under 13 px, new numbers 20 px. No scrollWidth over clientWidth with the longest names ("Relations with Bosnia and Herzegovina" gets "...", the numbers are complete).
3. In grey (no colour) a second person names good, bad and neutral right in 10 of 10.
4. 6 different actions in 4 seconds: 1 open, 2 folded, the other 3 in the Journal, gold dot on.
5. A scroll that starts on each slider: no value changes. A sideways drag: the page does not scroll.
Old save: nothing to do. Balance: none.

---

# 2. MAP-12: the signs (picture map_signs)

## 2.1 The family

All signs are own line drawings on the same 20x20 grid, with the same round line ends as our present icons (svgI in ui.js). The paths are in lab_ui/lab.js, constant SG. Nothing is taken from another game. The shape of the ground tells the kind:

| Kind | Ground | Signs |
| --- | --- | --- |
| Places | none, filled white with a dark edge | town = dot. City = 2, 3 or 4 blocks, the largest with a spire. Capital = gold star left of it |
| Things that were built | dark square with a light edge, white line | fort = wall with battlements, port = anchor, mine = pick, factory = saw roof and chimney, university = square cap, training place = shield with a plus |
| Trouble | dark round, no edge | protests = one placard (yellow), strikes = two placards (yellow orange), riots = flame (orange), insurgency = flame over crossed bars (red). Damage, all white: light = house with a crack, heavy = house with half a roof, destroyed = broken walls with smoke |

More states, following the list of the Lead Designer:
- Building site: the sign of the work with a dashed gold edge, 75% strong.
- Factory after investment: second chimney (path factory2).
- Port without supply: a light bar across the anchor. Lost capital: an empty star with a gap.
- Deposit without a mine: small empty diamond, 8 px, only Close.
- Being taken: round ground with a ring that fills up in the colour of the country that takes it. Stopped: two bars in the middle.
- Battles keep their mark with the red edge. So round without an edge = trouble, round with a red edge = battle.

## 2.2 Size and zoom

| Zoom (width of a hex) | Signs per hex | Size of a sign | Shown |
| --- | --- | --- | --- |
| under 11 px | 0 | star 10 px | capitals |
| 11 to 16 | 1 | 17 px | large cities, forts, building sites, unrest (one per region), heavy damage |
| 16 to 22 | 1 | 17 px | also ports, mines, factories, light damage, training place, unrest per district |
| 22 to 44 | 2 | 20 px | the same, all cities and towns |
| from 44 | 4 | 20 px | also universities and deposits |

One difference to his table: he starts ports, mines and factories at 22 px. I start them at 16 px. Reason: a sign of 17 px fits there, and only below about 19 px do Istanbul and İzmir fit on one phone screen. At 22 px you would never see two cities with their ports together. His order for "no space" stays.

## 2.3 Place

- Empty hex: the sign is in the middle.
- With a town, city or brigade: first free place of right above, right, left above, left, above, below right, below left, below, one hex to the right, one hex to the left. A sign never covers a brigade number, a battle or another sign.
- Names come after the signs: below the place, else above it. A place with a sign always shows its name from 16 px, also a small town. A name that the edge of the screen would cut is left out.
- The hex card shows the same sign before its words.

## 2.4 The key

Map mode menu, last two rows: "Signs: on" (switch) and "What do the signs mean?". The key opens at the right side, 150 wide, text 13 px, closes with a tap on the map. In the picture it is open. In the menu it must be 44 px high per row.

## 2.5 The light

When something is finished or starts: the sign grows from 60% to 100% in 0.3 seconds. Around it a ring in light gold (#ffe8aa) opens from 10 to 22 px, twice, 0.6 seconds each, with a soft glow below the brigades. Together 1.5 seconds. Sound "good", once.
- New unrest or damage: same movement, orange (#ff9a4a), one ring, no sound.
- Out of sight: the light waits and plays when you first see the place, at most 30 game days. Not saved.
- Gone: fades in 0.5 seconds.
- With "less movement": ring stands still for 1.5 seconds.
- Battery (SYS-4): the drawing loop stays awake only for these 1.5 seconds.

## 2.6 How to draw it cheaply

All signs are drawn once into one small picture (for each size). The map only copies them. The list "which sign in which hex" is made on the day something changes, not in each picture. Target: at most 1 ms more for each picture at 60 signs. The programmer measures it with the tick and drag tests.
Code: render.js drawOverlay, new step between "units" and "labels". The dot in the loop over M.places is replaced.
Old save: signs are worked out from the save, so they are there at once. Balance: none.

## 2.7 Test

The pixel test of the Map Artist (review/map_art/shots2.py) changes more than 0 pixels for each sign. Script: no overlap between the boxes of signs, brigade numbers and names at hex widths 11, 16, 22, 30, 44, 60 around Istanbul, Athens, Kyiv and the Ruhr. At 100% phone size, a person names 14 of 15 signs right after reading the key once.

---

# 3. The screen faults

**BUG-58, the budget number.** The top bar shows it on the phone: "−$41 bn" (a year), with the coin. Money instead of percent, because results and forecasts speak in money too. Under $10 bn with one decimal. Red below −3% of GDP, green from 0, white between, as today.
- Room (measured with the stand-in font): 30 px free in peace. With a war sign it just fits, 0 px free. For this: gap 5 px (today 8), reserves with one decimal ("1.6M"). If it still does not fit (large numbers, two digits of wars), the brigade number is hidden first.
- New: a tap on a number opens its page: brigades and reserves Military, stability Politics, budget Economy at "Overview", wars Diplomacy. Touch area 40 px high.
- The top bar becomes fully dark (today brigade numbers shine through).
- Code: index.html line 57 `html.nw860 #stats .wide{display:none}` goes away, ui.js updateTop.
- Test: 844x390, Türkiye, Germany, Russia, San Marino, peace and 3 wars: number visible, no overlap with the tabs.

**BUG-59, a quick second tap.** Two rules.
(a) After a tap on a button that changes the game, all buttons of that window ignore taps for 400 ms. Also the map. A tap only counts if the finger went down after that time. The tapped button shows for 400 ms that it was pressed (lighter, 2 px smaller).
(b) An action row keeps its place on the page after the tap. Only its words change ("Send aid" becomes "Stop the aid"). New rows are added at the end of their section.
- Wanted repeats still work: Train, tap, tap with half a second between makes two brigades.
- Code: ui.js:86 and the guard at ui.js:816 (renew openedAt at every redraw after an action), ui.js:110 for panels.
- Test: the 6 double taps of the UI Programmer (c_fast.py, 0.18 seconds): exactly 1 action each. With 0.6 seconds: 2 brigades.

**BUG-60, a card opens while a finger is on the map.** The clock stops at once, but the card waits until all fingers are up, plus 300 ms. The map does not jump before. So your order goes where your finger is, you see its line, then the card comes. The same for drawing a front, an arrow, the select box, moving the map, and sliders.
- Code: ui.js eventCard / nextCard: if ptrs.size or a slider is held, wait. centerOn only after the card is open.
- Test: b_drag.py of the UI Programmer: 8 brigades towards Kırıkkale, card in the middle of the drag: all 8 go to Kırıkkale. Card opens within 0.5 seconds after finger up.

**BUG-61, an open decision is lost.** After "Continue", the same card is open again: same title, text and choices, and the clock stands still. The map is where it was. Waiting cards come after it in the same order.
- How: every card gets a source (name of the function that makes it, and its values). The save keeps the list of open and waiting cards: source, day and the random number at that moment. On loading the game makes the card again from it. A card without a source must not be lost either: while it is open, the game does not write over the last save.
- If a card cannot be made again (a new version of the game), a slip says: "The decision of 12 Mar is gone. Nothing was chosen."
- Old save: has no list, nothing to show.
- Test: all kinds of cards, one open and one waiting, reload, Continue: both there, same words. Choose: same effect as without reload.

**BUG-62, a failed save.** It must be seen, and it must not scare.
- At the first failure: slip with the bad mark: "The game could not be saved. Last save: 12 minutes ago." It stays until tapped. A tap opens the Game page.
- As long as it lasts: an orange triangle with "!" on the menu button in the top bar (12 px, not only a colour).
- Game page, first row: what happened ("The phone has no room for the save" or "The browser does not allow saving"), last good save with game date and clock time, button "Try again".
- The game tries again every 60 seconds and at each pause. When it works: slip "Saved again.", the triangle goes.
- Only the save on the phone counts for this. A failed cloud save stays a line on the Game page, as today.
- The old save must stay whole. Code: core.js:413, `catch (e) { }` does nothing today. savedDay (core.js:414) may only be set after success.
- Test: make localStorage.setItem throw: slip within 1 second, triangle on. Make it work: gone within 60 seconds. Loading in between gives the last good save.

**BUG-12, the hex card shows hidden brigades.** The card uses the same rule as the map (seenNow in render.js drawOverlay, one shared function). In a hex that we cannot see, the card always says: "Brigades: not known. Spies or our brigades nearby would show them." Also when no brigade is there, otherwise the text tells you by itself. Same rule for a battle between others in fog and for the odds in the order line.
- Code: ui.js:427 (us = uAt(h)).
- Test: 20 foreign hexes in fog, 10 with and 10 without brigades: same text in all 20. With "rec1" or spies: the real list.

**BUG-63, colours and brigade numbers.**
- Romania: #8a6fb8 (violet, today #c9b34a). Distance to Ukraine 63, before 6 (CIEDE2000, under 10 is hard on a phone). To its other neighbours 21 or more.
- Slovenia: #b58ac9 (lilac, today #a8c27a). Distance to Italy 45, before 10. To its other neighbours 21 or more.
- All others keep their colour. I looked at Romania on the map: very clear. The colours are no statement about a country.
- Brigades below 44 px hex width: always a box of 19x14 with the number in 12.5 px. Ground: the colour of the country at half strength. Edge: light, 1 px. So a Turkish box on Turkish land is easy to see.
- Boxes of the same country that would touch become one box with the sum. It stands where most brigades are. A tap on it zooms in so that the boxes come apart. Boxes of different countries are moved apart, at most 12 px.
- Shown from 7 px hex width, as today.
- Code: map.json `col` for ROU and SVN (or one small table that wins over the file), render.js "stack marker".
- Old save: colours come from the map file, so they change at once. Balance: none.
- Test: all 105 pairs of neighbours, ROU-UKR and ITA-SVN over 20. At hex widths 8, 11, 14, 18, 30: each box has a number of at least 12 px, no two boxes overlap.

---

# 4. Decision for the CEO

1. **Where should the result of an action appear?**
   - A: always at the top left. Country pages and cards then open on the right side, a bit narrower than today. (result_line_A)
   - B: always at the bottom right, at the foot of the open window. (result_line_B)
   - My recommendation: A, because your right thumb never covers it.

Everything else in this file I decided myself.

# 5. Not sure

- Not tested on the iPhone. If a slip in the corner is noticed quickly enough while the eyes are on the right, only the CEO's hand and eye can tell. If not: a short gold light around the slip.
- The country page 476 px wide gets longer, my guess is 15%. I did not build it.
- In war the top bar has no room left. Measured with the stand-in font; the real one is probably a little narrower.
- BUG-61: there are about 47 places in the code that open a card. The way with sources is clean but it is the most work in this list. The Tech Lead should look at it.
- The four unrest signs are easy to tell apart at 20 px. At 17 px, one and two placards are close. The words in the hex card help.
- The pictures show only the signs that were asked for. In the real game Istanbul would also have a port sign and a factory sign. Brigade boxes that would lie half under a window were left out of the pictures. Country names were moved away from windows for the pictures. That is not a rule for the game.
- Moving boxes of different countries apart (BUG-63) is a rule I did not draw. In the lab they still overlap at 11 px hex width, for example near Edirne.
- The narrower country page, the folded slips, the "set" state of a slider and the fault screens (BUG-59 to 62) are described, not drawn.
