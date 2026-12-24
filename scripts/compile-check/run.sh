#!/usr/bin/env bash
#
# run.sh [config-name ...] — compile KyberStation's generated config.h files
# with the real Proffieboard toolchain against a pinned ProffieOS.
#
# Needs arduino-cli with the proffieboard:stm32l4 core, and built packages.
# With no arguments it compiles every config generate.mjs writes.
# A path to a config.h of your own works too.
#
#   PROFFIEOS_REF   tag to build against            (default v7.12)
#   PROFFIEOS_SRC   repo to clone it from, URL or local path
#   WORK_DIR        scratch folder                  (default: a new temp dir)
#   USB             USB mode of the build        (default cdc_msc)
#   JOBS            builds to run at once           (default 3)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
REF="${PROFFIEOS_REF:-v7.12}"
SRC="${PROFFIEOS_SRC:-https://github.com/profezzorn/ProffieOS.git}"
WORK="${WORK_DIR:-$(mktemp -d)}"
JOBS="${JOBS:-3}"
export USB="${USB:-cdc_msc}"
mkdir -p "$WORK"

node "$ROOT/scripts/compile-check/generate.mjs" "$WORK/configs"

# The hand-written configs behind the bundled firmware binaries.
for f in "$ROOT"/firmware-configs/*.h; do
    cp "$f" "$WORK/configs/firmware-$(basename "$f")"
done

if [ ! -d "$WORK/ProffieOS" ]; then
    git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$REF" "$SRC" "$WORK/ProffieOS"
fi

if [ $# -eq 0 ]; then
    set -- $(cd "$WORK/configs" && ls ./*.h | sed 's|^\./||; s|\.h$||')
fi

names=()
for arg in "$@"; do
    case "$arg" in
        *.h) cp "$arg" "$WORK/configs/$(basename "$arg")"; names+=("$(basename "$arg" .h)") ;;
        *) names+=("$arg") ;;
    esac
done

build_one() {
    local name="$1" dir="$WORK/build/$1" board=ProffieboardV3-L452RE:dosfs=sdmmc1
    [ -f "$WORK/configs/$name.h" ] || { echo "FAIL $name (no such config)"; return 1; }
    grep -q 'proffieboard_v2_config.h' "$WORK/configs/$name.h" && board=ProffieboardV2-L433CC:dosfs=sdspi
    rm -rf "$dir"
    mkdir -p "$dir"
    # The sketch folder must be called ProffieOS.
    cp -R "$WORK/ProffieOS" "$dir/ProffieOS"
    cp "$WORK/configs/$name.h" "$dir/ProffieOS/config/kyberstation.h"
    { echo '#define CONFIG_FILE "config/kyberstation.h"'; cat "$WORK/ProffieOS/ProffieOS.ino"; } \
        > "$dir/ProffieOS/ProffieOS.ino"
    if arduino-cli compile \
        --fqbn "proffieboard:stm32l4:$board,usb=$USB" \
        --build-path "$dir/out" "$dir/ProffieOS" > "$dir/log" 2>&1; then
        echo "PASS $name — $(grep -m1 'Sketch uses' "$dir/log" || true)"
    elif grep -qE 'will not fit in region|text section exceeds available space' "$dir/log" && ! grep 'error:' "$dir/log" | grep -qv 'collect2: error: ld returned'; then
        # A quarter of the gallery is more than any saber holds. Everything
        # compiled; only the final link, or the size check after it, ran out
        # of flash.
        echo "PASS $name — compiles (too large to link, expected for bulk configs)"
    else
        echo "FAIL $name"
        grep -E 'error:|Error' "$dir/log" | cut -c1-300 | sort | uniq -c | sort -rn | head -15
        return 1
    fi
}
export -f build_one
export WORK

printf '%s\n' "${names[@]}" | xargs -P "$JOBS" -I{} bash -c 'build_one "$1"' _ {}
