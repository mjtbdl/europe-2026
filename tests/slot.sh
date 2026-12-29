#!/bin/bash
# slot.sh COMMAND...   waits for one of the two places for heavy work on this machine, then runs the command. PLACES=4: four places, for a machine with four cores.
# With NOLOCK=1 it runs at once. With PLACE=1 (or 2) it takes only this place and leaves the other one to the others.
if [ -n "$PLACE" ]; then exec 9>"/tmp/heavy.lock$PLACE"; flock 9
elif [ -z "$NOLOCK" ]; then
  while :; do
    for n in $(seq ${PLACES:-2}); do exec 9>"/tmp/heavy.lock$n"; flock -n 9 && break 2; done
    # both taken: stand in the queue of one of them for a moment, otherwise a waiting flock always comes first
    exec 9>"/tmp/heavy.lock$((RANDOM % ${PLACES:-2} + 1))"; flock -w 3 9 && break
  done
fi
exec "$@"
