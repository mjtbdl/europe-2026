#!/bin/bash
# slot.sh COMMAND...   waits for one of the two places for heavy work on this machine, then runs the command.
# With NOLOCK=1 it runs at once.
if [ -z "$NOLOCK" ]; then
  while :; do for n in 1 2; do exec 9>"/tmp/heavy.lock$n"; flock -n 9 && break 2; done; sleep 0.5; done
fi
exec "$@"
