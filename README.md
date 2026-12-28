# Europe 2026

A real-time grand strategy game on a hex map of Europe, for a phone held sideways.

Play: open the GitHub Pages link in Safari, then Share > Add to Home Screen for full screen and offline play.

## Versions

The number stands on the start screen and in the Game menu. Release 1 is 1.0, its first repair 1.1, release 2 is 2.0.
The number is `VERSION` in `core.js`.

| Version | Date | Commit |
|---|---|---|
| 1.1 | 28 December 2026 | the one that closed Europe TEST |
| 1.0 | 28 December 2026 | `3da3e48` |
| Release 0 | 23 December 2026 | `86624a1` |

There is one game. The test version "Europe TEST" was closed with 1.1. `test/` only removes what it left on a phone. To get it
back, take `test/`, `tools/build_site.py`, `tools/test_icons/` and `tests/site_t.py` from `3da3e48`.

To go back to release 0: put the files in the root of the project back to `86624a1`. The first time version 1.0 opens a game
from release 0, it keeps the old save on the phone as `eu2026-save-old`.
