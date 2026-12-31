#!/bin/bash
# One command before a version goes online: a new number, the offline copy, all quick checks, Safari's engine. It says READY or why not, and changes only sw.js.
#   tools/release.sh        needs: pip install playwright; for Safari's engine also: apt-get install webkit2gtk-driver xvfb; pip install selenium
cd "$(dirname "$0")/.." || exit 1; no() { echo "NOT READY: $*"; exit 1; }
v() { grep -o "VERSION = '[^']*'" | head -1 | cut -d"'" -f2; }; NEW=$(v < core.js); git fetch -q origin main; OLD=$(git show origin/main:core.js | v)
[ -n "$NEW" ] && [ "$NEW" != "$OLD" ] || no "the version is still $OLD. Raise VERSION in core.js"
[ -z "$(git log HEAD..origin/main --oneline)" ] || no "main has newer work. Merge it first"
for f in *.js; do node --check "$f" || no "$f"; done
python3 tools/sw.py write || no "sw.js"
export CHROME=${CHROME:-/opt/pw-browsers/chromium} PLACES=${PLACES:-4}; mkdir -p tests/out
if command -v WebKitWebDriver xvfb-run >/dev/null; then (timeout 400 xvfb-run -a -s "-screen 0 1400x1100x24" python3 tests/keys_webkit.py > tests/out/webkit.txt 2>&1; echo $? > tests/out/webkit.code) & else echo "Safari's engine is not here, so it is NOT checked"; echo 0 > tests/out/webkit.code; fi
tests/check.sh quick . | tee tests/out/release.txt; [ "${PIPESTATUS[0]}" = 0 ] || no "a check failed"
wait; [ "$(cat tests/out/webkit.code)" = 0 ] || { tail -5 tests/out/webkit.txt; no "Safari's engine"; }
python3 tools/sw.py || no "a file changed while the checks ran"; echo "READY: version $NEW after $OLD"
