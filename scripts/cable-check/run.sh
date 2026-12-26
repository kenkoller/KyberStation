#!/usr/bin/env bash
#
# run.sh — check files over the cable without a saber.
#
# Runs the Proffieboard's own code for its card, ProffieOS's own way to it and
# our commands (packages/codegen/src/cable.ts) on this computer, on the image of
# a card, and lets the page's own code (apps/web/lib/install/cable.ts) put files
# on it. Afterwards the system's own check looks the card over.
#
# Needs built packages (pnpm build), clang++, macOS's own disk tools,
# and the Proffieboard core 4.6 of arduino-cli. PROFFIEOS_REF, PROFFIEOS_SRC
# and WORK_DIR as in ../compile-check/run.sh.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REF="${PROFFIEOS_REF:-v7.12}"
SRC="${PROFFIEOS_SRC:-https://github.com/profezzorn/ProffieOS.git}"
WORK="${WORK_DIR:-$(mktemp -d)}"
CORE="${CORE:-$HOME/Library/Arduino15/packages/proffieboard/hardware/stm32l4/4.6}"
OUT="$WORK/cable"
mkdir -p "$OUT"
if [ ! -d "$WORK/ProffieOS" ]; then
    git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$REF" "$SRC" "$WORK/ProffieOS"
fi

node "$HERE/talk.mjs" commands "$OUT/commands.h"

# Our stand-ins come first; the code for the card and for USB is the board's own.
SYSTEM="$CORE/system/STM32L4xx"
USB="$SYSTEM/Source/stm32l4_usbd_cdc.c"
{
    cat "$HERE/board/usb.h"
    sed -n '/^static void stm32l4_usbd_cdc_rx_ready2/,/^}/p' "$USB"
    sed -n '/^unsigned int stm32l4_usbd_cdc_receive(/,/^}/p' "$USB"
} > "$OUT/ring.h"
for h in dosfs_core dosfs_device dosfs_api dosfs_config dosfs_port; do cp "$SYSTEM/Include/$h.h" "$OUT/"; done
cp "$SYSTEM/Source/dosfs_core.c" "$SYSTEM/Source/dosfs_device.c" "$CORE/cores/stm32l4/FS.h" "$CORE/cores/stm32l4/FS.cpp" "$OUT/"
FLAGS="-O1 -g -w -include stddef.h -fsanitize=address,undefined -fno-sanitize=alignment -I $HERE/board -I $OUT -I $WORK/ProffieOS"
"${CC:-clang}" $FLAGS -c "$OUT/dosfs_core.c" -o "$OUT/core.o" &
"${CC:-clang}" $FLAGS -c "$OUT/dosfs_device.c" -o "$OUT/device.o" &
"${CXX:-clang++}" $FLAGS -std=c++17 -c "$HERE/saber.cpp" -o "$OUT/saber.o"
wait
"${CXX:-clang++}" -fsanitize=address,undefined "$OUT"/{core,device,saber}.o -o "$OUT/saber"

node "$HERE/talk.mjs" check "$OUT"
