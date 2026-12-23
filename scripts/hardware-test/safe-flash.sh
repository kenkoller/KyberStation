#!/usr/bin/env bash
#
# safe-flash.sh — Guarded custom-firmware flash for Proffieboard V3.
#
# Checks the image can boot, checks a factory backup exists, prints the
# restore command, then writes the image to the start of flash.
#
# Every custom flash on the bench V3.9-BT through 2026-05-19 failed. The
# likely cause (found 2026-10-01, NOT yet confirmed on the bench) is that we
# flashed ProffieOS.ino.iap, which lacks the boot block. Flash the .dfu.
#
# Usage:
#   scripts/hardware-test/safe-flash.sh \
#     --firmware /path/to/build/ProffieOS.ino.dfu \
#     --backup-dir backups/89sabers-v39bt-factory-2026-05-14 \
#     --i-know-this-is-experimental
#
# Required flags:
#   --firmware PATH   ProffieOS.ino.dfu from arduino-cli (the DFU suffix is
#                     stripped for you), or an already-stripped .bin.
#                     .iap files are refused: see prepare-image.sh.
#   --backup-dir DIR  factory-state backup dir to verify against;
#                     this script will NOT proceed without it
#   --i-know-this-is-experimental
#                     explicit ack that this path is not bench-proven yet
#
# Optional:
#   --serial SERIAL   only flash the DFU device with this serial number.
#                     Use it when more than one board is plugged in.
#   --no-leave        write without :leave (you handle reset manually).
#   --skip-fingerprint-check
#                     for any board other than the V3.9-BT: check the backup
#                     against its own SHA256SUMS.txt instead of the May 14
#                     factory hashes.
#
# What this script does NOT do:
#   - Touch Option Bytes (alt=1) or OTP. ProffieOS doesn't need either.

set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"

# --- defaults ---
FIRMWARE=""
ADDR="0x08000000"   # start of flash: boot block first, then ProffieOS
BACKUP_DIR=""
SERIAL=""
ACK=0
SKIP_FINGERPRINT=0
USE_LEAVE=1
MAX_BYTES=524288    # the STM32L452RE has 512 KiB; the factory image uses ~334 KB

# --- parse args ---
while [ $# -gt 0 ]; do
    case "$1" in
        --firmware) FIRMWARE="$2"; shift 2;;
        --bank)
            echo "ERROR: --bank was removed. The image spans both halves of flash and" >&2
            echo "  always starts at $ADDR." >&2
            exit 1;;
        --serial) SERIAL="$2"; shift 2;;
        --backup-dir) BACKUP_DIR="$2"; shift 2;;
        --i-know-this-is-experimental) ACK=1; shift;;
        --no-leave) USE_LEAVE=0; shift;;
        --skip-fingerprint-check) SKIP_FINGERPRINT=1; shift;;
        -h|--help)
            sed -n '/^# Usage:/,/^$/p' "$0" | sed 's/^# \{0,1\}//'
            exit 0
            ;;
        *) echo "Unknown flag: $1" >&2; exit 1;;
    esac
done

# --- validate args ---
if [ "$ACK" != "1" ]; then
    cat >&2 <<'EOF'
ERROR: --i-know-this-is-experimental flag is required.

No custom firmware has booted on the 89sabers V3.9-BT yet (11 attempts,
May 2026). Those attempts wrote a .iap file with no boot block, which is
the likely cause, but a corrected flash has not been tested on it.

Before passing this flag, read:
  docs/FLASH_GUIDE.md (section 11)

For preset changes on this board, use the runtime-preset path instead
(no flashing required):
  scripts/hardware-test/load-runtime-presets.sh path/to/presets.ini

If you're flashing a stock Proffieboard (not vendor-customized) the
recommended path is the documented workflow in:
  docs/FLASH_GUIDE.md
EOF
    exit 2
fi

if [ -z "$FIRMWARE" ] || [ -z "$BACKUP_DIR" ]; then
    echo "ERROR: --firmware and --backup-dir are required." >&2
    echo "Run with --help for usage." >&2
    exit 1
fi

if [ ! -f "$FIRMWARE" ]; then
    echo "ERROR: firmware not found: $FIRMWARE" >&2
    exit 1
fi

# --- check the image before touching the board ---
WORK_FW="$(mktemp)"
trap 'rm -f "$WORK_FW"' EXIT
"$HERE/prepare-image.sh" "$FIRMWARE" "$WORK_FW" >/dev/null
FW_SIZE=$(wc -c < "$WORK_FW" | tr -d ' ')
if [ "$FW_SIZE" -gt "$MAX_BYTES" ]; then
    echo "ERROR: firmware is $FW_SIZE bytes; the chip holds $MAX_BYTES." >&2
    exit 1
fi
echo "==> Firmware: $FIRMWARE ($FW_SIZE bytes without DFU suffix, boot block present ✓)"

# --- verify backup dir ---
if [ ! -d "$BACKUP_DIR" ]; then
    echo "ERROR: backup dir not found: $BACKUP_DIR" >&2
    exit 1
fi
BANK1_BACKUP="$BACKUP_DIR/bank1-pre.bin"
BANK2_BACKUP="$BACKUP_DIR/bank2-pre.bin"
for f in "$BANK1_BACKUP" "$BANK2_BACKUP"; do
    if [ ! -f "$f" ]; then
        echo "ERROR: missing backup file: $f" >&2
        exit 1
    fi
done

EXPECTED_BANK1_SHA="d881a8e781b6199e5894efacab1500b79a24cdfa1979c8ac0f9c22d2b62e1c85"
EXPECTED_BANK2_SHA="61d9f615a8320facd71df368229b9958214a3535637e2800f1584efb3e910185"

BANK1_SHA=$(shasum -a 256 "$BANK1_BACKUP" | awk '{print $1}')
BANK2_SHA=$(shasum -a 256 "$BANK2_BACKUP" | awk '{print $1}')

if [ "$SKIP_FINGERPRINT" = "0" ]; then
    if [ "$BANK1_SHA" != "$EXPECTED_BANK1_SHA" ] || \
       [ "$BANK2_SHA" != "$EXPECTED_BANK2_SHA" ]; then
        echo "ERROR: backup fingerprint mismatch — refusing to flash." >&2
        echo "  This backup is not the known 2026-05-14 V3.9-BT factory dump." >&2
        echo "  For any other board, pass --skip-fingerprint-check." >&2
        exit 1
    fi
    echo "==> Backup fingerprints match May 14 V3.9-BT factory dump ✓"
else
    echo "==> Not the V3.9-BT: checking the backup against its own SHA256SUMS.txt"
    for f in bank1-pre.bin bank2-pre.bin; do
        if ! (cd "$BACKUP_DIR" && grep " $f\$" SHA256SUMS.txt | shasum -a 256 -c -); then
            echo "ERROR: $f does not match SHA256SUMS.txt. Refusing to flash without" >&2
            echo "  a good backup." >&2
            exit 1
        fi
    done
fi

# --- verify dfu-util sees the chip ---
echo
echo "==> Checking dfu-util sees the chip..."
if ! grep -q "0483:df11" <<< "$(dfu-util -l 2>&1)"; then
    echo "ERROR: No DFU device at 0483:df11." >&2
    echo "  Enter DFU mode and re-run." >&2
    exit 1
fi

# --- print recovery handle, then flash ---
RECOVERY_CMD="$HERE/restore-factory.sh"
[ "$SKIP_FINGERPRINT" = "0" ] || RECOVERY_CMD="$RECOVERY_CMD --other-board"
[ -z "$SERIAL" ] || RECOVERY_CMD="$RECOVERY_CMD --serial $SERIAL"
RECOVERY_CMD="$RECOVERY_CMD \"$BACKUP_DIR\""
echo
echo "==> If this flash fails, recovery command (paste in another terminal):"
echo "      $RECOVERY_CMD"
echo

if [ "$USE_LEAVE" = "1" ]; then
    LEAVE_ADDR="${ADDR}:leave"
else
    LEAVE_ADDR="$ADDR"
fi

DFU_ARGS=(-d 0x0483:0xdf11 -a 0 -s "$LEAVE_ADDR")
if [ -n "$SERIAL" ]; then
    DFU_ARGS+=(-S "$SERIAL")
fi

echo "==> Writing firmware → $LEAVE_ADDR..."
dfu-util "${DFU_ARGS[@]}" -D "$WORK_FW"

echo
if [ "$USE_LEAVE" = "1" ]; then
    echo "==> Flash + leave complete. The chip should now attempt to boot."
    echo
    echo "    Within ~5 seconds, check:"
    echo "      ls /dev/cu.usbmodem*      (chip enumerated as USB CDC?)"
    echo "      tail -1 < /dev/cu.usbmodem*  (any output?)"
    echo
    echo "    If not, unplug USB and battery once: a cold start doesn't"
    echo "    depend on the bootloader's hand-off."
    echo "    If no enumeration in 30s and the saber's power button does"
    echo "    nothing: the flash did not boot. Run the recovery command"
    echo "    above to return to factory state before retrying."
else
    echo "==> Flash complete (no :leave). The chip is still in DFU mode."
    echo "    Exit DFU manually when ready: dfu-util -e"
fi
