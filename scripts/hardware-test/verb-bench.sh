#!/usr/bin/env bash
#
# verb-bench.sh — put each ProffieOS runtime verb on the saber, one at a time,
# and write down how it compares with what KyberStation says it will do.
#
# Works over USB serial on any firmware that has the named styles (the 89sabers
# factory build and KyberStation's own both do). It changes only the style of
# the preset the saber is on, and puts the old style back when it ends, however
# it ends.
#
# Firmware that shows the SD card to the computer (KyberStation's does) can't
# save a style while the card is mounted there: it answers "SD card is busy".
# Eject the card first, or write the verbs to the card's presets.ini and
# presets.tmp instead (bench-logs/verb-bench-2026-12-23.md did that).
#
#   scripts/hardware-test/verb-bench.sh            # all verbs
#   scripts/hardware-test/verb-bench.sh fire       # only names containing "fire"
#   DRY_RUN=1 scripts/hardware-test/verb-bench.sh  # print the commands, send nothing
#
# Needs built packages (pnpm build). For the same comparison without a saber,
# against ProffieOS's own style classes: scripts/preview-check/run.sh verb
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERIAL="$HERE/proffie-serial.sh"
LOG="$HERE/bench-logs/verb-bench-$(date +%Y-%m-%d).md"
FILTER="${1:-}"

send() {
  if [ -n "${DRY_RUN:-}" ]; then echo "    > $1"; else RX_TIMEOUT="${2:-1}" "$SERIAL" "$1"; fi
}

# name <TAB> style string <TAB> what the app tells the user
LIST="$(node "$HERE/verb-bench-list.mjs")" || { echo "Could not build the verb list. Run pnpm build first." >&2; exit 1; }

if [ -z "${DRY_RUN:-}" ]; then
  # First STYLE= line is blade 1. Without it there is nothing to put back, so stop.
  OLD="$(RX_TIMEOUT=2 "$SERIAL" show_current_preset | tr -d '\r' | sed -En 's/^STYLE1?=//p' | head -1)"
  if [ -z "$OLD" ]; then
    echo "Could not read the current preset's style (is the saber plugged in and booted?). Nothing was changed." >&2
    exit 1
  fi
  echo "Current style saved: $OLD"
  trap 'echo; echo "Putting the old style back…"; RX_TIMEOUT=1 "$SERIAL" "set_style1 $OLD" >/dev/null; echo "Done."' EXIT
  mkdir -p "$(dirname "$LOG")"
  { echo; echo "## Runtime verbs on the saber — $(date '+%Y-%m-%d %H:%M')"; echo; RX_TIMEOUT=1 "$SERIAL" version | tr -d '\r' | sed 's/^/    /'; echo; } >> "$LOG"
fi

STEPS=(
  "Ignite. Does it take about 1 second, and how does it come on?"
  "Let it hum. Color and movement?"
  "Swing it. Any change?"
  "Clash. What color flashes? (The design asks for magenta.)"
  "Blast. What color? (The design asks for green.)"
  "Hold a lockup. What does the blade do? (The design asks for amber.)"
  "Retract. About 2 seconds?"
)

while IFS=$'\t' read -r NAME STYLE NOTE <&3; do
  [[ -n "$FILTER" && "$NAME" != *"$FILTER"* ]] && continue
  echo
  echo "=== $NAME ==="
  echo "  $STYLE"
  echo "  The app says: $NOTE"
  send "set_style1 $STYLE" 1 >/dev/null
  [ -n "${DRY_RUN:-}" ] && { echo "    > set_style1 $STYLE"; continue; }
  { echo "### $NAME"; echo; echo "\`$STYLE\`"; echo; echo "App: $NOTE"; echo; } >> "$LOG"
  for STEP in "${STEPS[@]}"; do
    read -r -p "  $STEP  [Enter = as the app says, s = skip verb] " ANSWER
    [ "$ANSWER" = s ] && break
    echo "- $STEP — ${ANSWER:-as the app says}" >> "$LOG"
  done
  echo >> "$LOG"
done 3<<< "$LIST"

[ -z "${DRY_RUN:-}" ] && echo && echo "Notes are in $LOG"
exit 0
