# Bench test: does the blackboard boot from a full image?

> **Result, 2026-12-23: yes.** Test 1 and test 2 both passed. The board was never damaged; the May images were missing their boot block. An 11-preset image (four basics and the seven motion styles) then worked with a blade in the hilt. Follow-ups: taps needed to be too hard at 4.5 G, so exports now have a Tap force setting, and some audio stuttering is still unexplained.
>
> Once the board runs, `./proffie-serial.sh RebootDFU` enters DFU mode without any buttons.

About 20 minutes. Uses the **blackboard** (89sabers V3.9 without Bluetooth, DFU serial `2081399A4B30`), not the gray board.

## What this settles

The firmware file that failed on this board on 2026-05-18 is, byte for byte, a normal ProffieOS build with its first 1 KiB missing. That 1 KiB is the boot block, and no board can start without it. So the board may never have been damaged.

Two older notes point the other way. On 2026-05-15 a write to this board hung partway, and a dump from that day holds only the first half of the gray board's image. Later writes went through, so this test is still worth doing, but a hang here would be a real finding.

- **Test 1** flashes the same May build again, this time complete. Only the missing 1 KiB differs.
- **Test 2** flashes a KyberStation export for this chassis. It would be the first one confirmed on any saber.

The board doesn't start today, so there is no working state to lose. The scripts never write Option Bytes.

## The kit

Everything is in `backups/bench-blackboard-2026-12-22/` in the main checkout (not in git): both images, the config behind the second one, and copies of the scripts. To rebuild the second image, see [the end of this page](#rebuilding-the-test-2-image).

Run every command below from that folder:

```bash
cd /Users/KK/Development/KyberStation/backups/bench-blackboard-2026-12-22
```

## Before you start

1. **Unplug the gray board** and any other board in DFU mode. The flash commands only write to the blackboard's serial number, but the backup reads whichever board it finds.
2. Put a charged battery and the SD card in the blackboard. The presets use the fonts `SmthGrey`, `Vader`, `Yoda` and `Rainbow` from its original card; without them you hear an error, but the blade still works.
3. Keep the blade clear of people and objects. Twisting, swinging or stabbing can turn it on, and the volume is set to 1800.

## 1. Enter DFU mode

With the saber plugged in and running: `scripts/hardware-test/proffie-serial.sh RebootDFU`. If it doesn't answer, hold BOOT on the board, press and release RESET, then release BOOT. Then check:

```bash
dfu-util -l
```

You should see `0483:df11` and serial `2081399A4B30`. A different serial means a different board: stop.

## 2. Back up what is on it now

```bash
./backup-proffieboard-v3.sh "$PWD/blackboard-before-test"
```

A warning about the vector table is fine here.

## 3. Test 1: the May build, complete

```bash
./safe-flash.sh --firmware test1-may-build-complete.dfu --backup-dir blackboard-before-test --serial 2081399A4B30 --skip-fingerprint-check --i-know-this-is-experimental
```

Then unplug USB, take the battery out and put it back, and plug USB in **without holding any button**. Wait 10 seconds:

```bash
./proffie-serial.sh version
```

| What happens | What it means |
|---|---|
| It prints a version and `config/89V3_allfont.h` | **The board is fine and the diagnosis is right.** Go to test 2. |
| `No /dev/cu.usbmodem* device found`, but POWER lights the blade | It boots, and only USB is faulty. Go to test 2 and judge by eye. |
| Only the green LED, as in May, or nothing at all | See [If test 1 fails](#if-test-1-fails). |

## 4. Test 2: a KyberStation export

Enter DFU mode again (step 1), then:

```bash
./safe-flash.sh --firmware test2-kyberstation-export.dfu --backup-dir blackboard-before-test --serial 2081399A4B30 --skip-fingerprint-check --i-know-this-is-experimental
```

Power-cycle as before and run `./proffie-serial.sh version`. It should name `config/kyberstation.h`. Then try each preset. Select one with `./proffie-serial.sh "set_preset 0"` (0 to 3), or use the buttons.

| Preset | Should look like | Checks |
|---|---|---|
| 0 blue stable | Steady blue with a light shimmer; clash flashes white | Basics |
| 1 red pulse 60 bpm | Fades down and up **once per second**. Count 30 pulses: 30 seconds | Pulse speed |
| 2 green stutter 2 s | Climbs in steps for 2 seconds and never goes dark on the way | Multi-step ignition |
| 3 aurora | Moving bands of green shades, not a rainbow | Aurora colors |

Also note whether the crystal chamber lights up, and whether sound plays.

## If test 1 fails

**If the flash hangs** for more than two minutes, press Ctrl-C, enter DFU mode again and retry once. A second hang points to damaged flash memory: stop there and write it down.

**If it flashes but doesn't start**, one failed boot doesn't prove damage. Try, in this order:

1. Enter DFU mode, run the same command with `--no-leave` added, then power-cycle.
2. Read the first part back and compare it. No output from `cmp` means the write was good:

   ```bash
   dfu-util -d 0x0483:0xdf11 -a 0 -S 2081399A4B30 -s 0x08000000:206200 -U readback.bin
   ```

   ```bash
   cmp readback.bin test1-may-build-complete.bin
   ```

3. If the write was good and it still doesn't start, the board itself becomes the main suspect again. The next step is an ST-Link debugger, not the gray board.

To put back what was there before:

```bash
./restore-factory.sh --other-board --serial 2081399A4B30 blackboard-before-test
```

**Don't move on to the gray board** unless test 1 boots here. It is the working saber.

## What to write down

- Test 1: did `version` answer? Did the blade light? Any sound?
- Test 2: the same, plus anything in the preset table that looked different.
- The full terminal output of anything that failed.

If both work, the next changes are the V3.9 and V3.9-BT `customFirmware` values in `packages/hardware-profiles`, section 11 of the [flash guide](FLASH_GUIDE.md), and then the gray board.

## Rebuilding the test 2 image

Needs `pnpm build`, `arduino-cli` and the Proffieboard core 4.6. `WORK` is any empty folder.

```bash
mkdir -p "$WORK/configs" && node scripts/hardware-test/bench-test-config.mjs "$WORK/configs/bench-blackboard.h"
```

```bash
USB=cdc WORK_DIR="$WORK" scripts/compile-check/run.sh bench-blackboard
```

The image is `$WORK/build/bench-blackboard/out/ProffieOS.ino.dfu`.
