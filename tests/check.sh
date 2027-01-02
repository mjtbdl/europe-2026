#!/bin/bash
# One command for all checks.
#   tests/check.sh quick [GAME_FOLDER]   after every change
#   tests/check.sh full  [GAME_FOLDER]   at the end of a package
# Default folder: this project. Ends with code 0 when everything passes, 1 when something fails.
# Every part waits by itself for one of the two places for heavy work (slot.sh): do not put flock in front of it.
# The full output of each part is kept in tests/out/check/<folder>/.
T=$(cd "$(dirname "$0")" && pwd); ROOT=$(dirname "$T"); MODE=${1:-quick}; GAME=$(cd "${2:-$ROOT}" 2>/dev/null && pwd)
case $MODE in quick|full) ;; *) echo "usage: tests/check.sh quick|full [game folder]"; exit 2;; esac
[ -f "$GAME/index.html" ] || { echo "no game in ${2:-$ROOT}"; exit 2; }
export GAME_DIR=$GAME; OUT="$T/out/check/$(echo "${GAME#/}" | tr / _)"; rm -rf "$OUT"; mkdir -p "$OUT"; T0=$SECONDS
# part NAME COMMAND...   runs in the background. It fails with a fail code, a line FAIL, CRASH or ERR, errors at the end, or no result at all
part() {
  local n=$1; shift
  ( t=$SECONDS; "$T/slot.sh" "$@" > "$OUT/$n.txt" 2>&1; code=$?; f="$OUT/$n.txt"
    if [ $code = 0 ] && ! grep -qE "^ *(FAIL|CRASH|ERR)|^errors [1-9]|^errors \[[^]]|Traceback" "$f" && [ -s "$f" ]; then r=ok; else r=FAILED; fi
    printf '%-7s %-12s %4ss  %s checks passed%s\n' "$r" "$n" "$((SECONDS-t))" "$(grep -cE '^ *(PASS|ok  )' "$f")" "$(o=$(grep -cE '^ *OPEN' "$f"); [ "$o" != 0 ] && echo ", $o limits not reached yet")" > "$OUT/$n.result"
    cat "$OUT/$n.result"; [ $r = ok ] || grep -E "^ *(FAIL|CRASH|ERR)|^errors|Error|Traceback" "$f" | head -12 | cut -c1-260 | sed 's/^/        /' ) &
}
all() { while [ "$(jobs -rp | wc -l)" -gt 0 ]; do wait -n; done; }
echo "$MODE checks of $GAME"
part base   node "$T/base_t.js" "$GAME"
part data   node "$T/data_t.js" "$GAME"
part deeds  node "$T/deeds_t.js" "$GAME"
part cities node "$T/cities_t.js" "$GAME"
part saves  node "$T/saves_t.js" "$GAME"
part peace  node "$T/peace_t.js"
part review node "$T/review_t.js"
part pass   node "$T/pass_t.js" "$GAME"
part five   node "$T/five_t.js" short
part r1_country node "$T/r1_country.js" "$GAME"
part r1_war node "$T/r1_war.js" "$GAME"
part r1_goals node "$T/r1_goals.js" "$GAME"
part r1_politics node "$T/r1_politics.js" "$GAME"
part r1_facts node "$T/r1_facts.js" "$GAME"
part r1_reports node "$T/r1_reports.js" "$GAME"
part r1_ends node "$T/r1_ends.js" "$GAME"
part r1_last node "$T/r1_last.js" "$GAME"
part r1_news node "$T/r1_news.js" "$GAME"
part r1_results node "$T/r1_results.js" "$GAME"
part r1_slow node "$T/r1_slow.js" "$GAME"
part r3_causes node "$T/r3_causes.js" "$GAME"
part r31_deals node "$T/r31_deals.js" "$GAME"
part r32_peace node "$T/r32_peace.js" "$GAME"
part r33_fighting node "$T/r33_fighting.js" "$GAME"
part r555_guard node "$T/r555_guard.js" "$GAME"
part r558_push node "$T/r558_push.js" "$GAME"
part r34_goals node "$T/r34_goals.js" "$GAME"
part r40_influence node "$T/r40_influence.js" "$GAME"
part r50_trade node "$T/r50_trade.js" "$GAME"
part r51_home node "$T/r51_home.js" "$GAME"
part r56_money node "$T/r56_money.js" "$GAME"
part r57_army node "$T/r57_army.js" "$GAME"
part r58_budgets node "$T/r58_budgets.js" "$GAME"
part r52_research node "$T/r52_research.js" "$GAME"
part r515_callup node "$T/r515_callup.js" "$GAME"
part r512_army node "$T/r512_army.js" "$GAME"
part open   python3 "$T/open_t.py"
part r59_map python3 "$T/r59_map.py"
part r510_goal node "$T/r510_goal.js" "$GAME"
part r5101_born node "$T/r5101_born.js" "$GAME"
part r5102_room python3 "$T/r5102_room.py"
part r511_danger node "$T/r511_danger.js" "$GAME"
part r513_pages python3 "$T/r513_pages.py"
part r514_duel node "$T/r514_duel.js" "$GAME"
part r518_art node "$T/r518_art.js" "$GAME"
part r516_war node "$T/r516_war.js" "$GAME"
part r517_free node "$T/r517_free.js" "$GAME"
part r523_deals node "$T/r523_deals.js" "$GAME"
part r519_answer node "$T/r519_answer.js" "$GAME"
part r520_fall node "$T/r520_fall.js" "$GAME"
part r524_spectate node "$T/r524_spectate.js" "$GAME"
part r524_screen python3 "$T/r524_screen.py"
part r522_music python3 "$T/r522_music.py"
all
if [ $MODE = full ]; then
  # one after another: some of them measure time
  for p in "flow" "guide_t" "guide_t portrait" "port" "pui_t" "ui5_t" "ui5_t upright" "r1_screen" "r1_screen upright" "r1_screen2" "r1_screen2 upright" "r1_results_ui" "r1_results_ui upright" "finish_t" "finish_t upright"; do set -- $p; part "$(echo "$p" | tr ' ' _)" python3 "$T/$1.py" $2; all; done
  [ -f "$ROOT/test/index.html" ] && { part site python3 "$T/site_t.py"; all; }
  # speed: today's game against this one, alone on the machine (both places)
  OLD=/tmp/europe-release-0; rm -rf $OLD; mkdir -p $OLD; git -C "$ROOT" archive 86624a1 | tar x -C $OLD
  n=speed; ( t=$SECONDS; flock /tmp/heavy.lock1 flock /tmp/heavy.lock2 node "$T/speed.js" "$GAME" $OLD "${SPEED_LIMIT:-1}" > "$OUT/$n.txt" 2>&1 && r=ok || r=FAILED; printf '%-7s %-10s %4ss  %s\n' $r $n $((SECONDS-t)) "$(tail -1 "$OUT/$n.txt")" | tee "$OUT/$n.result" )
  # the balance check starts its own games, two at a time, and waits for the places itself
  n=balance; ( t=$SECONDS; node "$T/balance.js" "$GAME" > "$OUT/$n.txt" 2>&1 && r=ok || r=FAILED; printf '%-7s %-10s %4ss  %s\n' $r $n $((SECONDS-t)) "$(tail -1 "$OUT/$n.txt")" | tee "$OUT/$n.result"; grep -E "^FAIL" "$OUT/$n.txt" | head -20 | cut -c1-200 | sed 's/^/        /' )
fi
bad=$(cat "$OUT"/*.result | grep -c "^FAILED"); parts=$(ls "$OUT"/*.result | wc -l)
if [ "$bad" = 0 ] && [ "$parts" -ge 7 ]; then echo "PASS all $parts parts in $((SECONDS-T0)) s"; exit 0; fi
echo "FAIL $bad of $parts parts in $((SECONDS-T0)) s. Details: $OUT"; exit 1
