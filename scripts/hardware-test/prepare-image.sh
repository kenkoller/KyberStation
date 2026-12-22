#!/usr/bin/env bash
#
# prepare-image.sh IN OUT — turn a compiled ProffieOS.ino.dfu into the raw
# bytes that belong at 0x08000000, and refuse anything that can't boot there.
#
# The Proffieboard core writes two files per build:
#   ProffieOS.ino.dfu  1 KiB boot block + ProffieOS. This is the one to flash.
#   ProffieOS.ino.iap  ProffieOS only, linked for 0x08000400. Written to
#                      0x08000000 it erases the boot block and nothing starts.
#
# Also accepts an already-stripped .bin or a full flash backup.
set -euo pipefail

if [ $# -ne 2 ]; then
    echo "usage: $0 <ProffieOS.ino.dfu> <out.bin>" >&2
    exit 1
fi
IN="$1"
OUT="$2"
[ -f "$IN" ] || { echo "ERROR: firmware not found: $IN" >&2; exit 1; }

SIZE=$(wc -c < "$IN" | tr -d ' ')
if [ "$SIZE" -lt 2048 ]; then
    echo "ERROR: $IN is too small to be ProffieOS ($SIZE bytes)." >&2
    exit 1
fi

# DFU suffix: 16 bytes ending in "UFD", 0x10, CRC32.
if [ "$(tail -c 8 "$IN" | head -c 4 | od -An -tx1 | tr -d ' \n')" = "55464410" ]; then
    SIZE=$((SIZE - 16))
fi

word() { # little-endian 32-bit word at byte offset $1
    od -An -tx1 -j "$1" -N 4 "$IN" | awk '{print $4 $3 $2 $1}'
}
# A Cortex-M vector table: stack pointer in RAM, then a reset address in flash.
has_vectors() {
    case "$(word "$1")" in 200[0-4]????) ;; *) return 1 ;; esac
    case "$(word $(($1 + 4)))" in 080?????) return 0 ;; *) return 1 ;; esac
}

if ! has_vectors 0; then
    echo "ERROR: $IN does not start with a boot vector table." >&2
    exit 1
fi
if ! has_vectors 1024; then
    echo "ERROR: $IN has no boot block, so the saber would not start." >&2
    echo "  This is what a .iap file contains. Use ProffieOS.ino.dfu from the" >&2
    echo "  same build folder instead." >&2
    exit 1
fi

head -c "$SIZE" "$IN" > "$OUT"
echo "$OUT ($SIZE bytes, boot block present)"
