# What the 2026 work sessions taught us

Collected 2026-12-22 while closing out the open KyberStation sessions. Some of this lived only in chat transcripts, a local-only commit (`788b9fc` on `claude/distracted-elion-f1e01b`) and an uncommitted worktree. Current plan: [`DEVELOPMENT_PLAN_2026-12.md`](../DEVELOPMENT_PLAN_2026-12.md). Newer lessons: [`SESSION_LEARNINGS_2026-12-24.md`](SESSION_LEARNINGS_2026-12-24.md).

## Flashing custom firmware

- **Cause of the failed flashes:** we wrote `ProffieOS.ino.iap`, which has no boot block, to `0x08000000`. Checked three ways: the core's build recipe removes the boot section for the `.iap`; in four local builds the `.dfu` from byte `0x400` on is identical to the `.iap`; and the factory dump has a boot vector table at `0` with ProffieOS's own at `0x400`. A 2026-05-18 bench log shows the stripped `.iap` going to `0x08000000`. **Confirmed on both bench boards on 2026-12-23.**
- **Why it took so long:** every test varied the config, USB option, bank or linker, and all of them used the same incomplete file. The vector table in the `.iap` looks valid, so the image passed inspection; it just belongs 1 KiB higher.
- **"Bank 1" and "Bank 2" are two halves of one image.** Flashing one half and keeping the factory's other half could never work either.
- **ST's headers define no BFB2 or dual-bank option bit for the STM32L452.** Older notes that decode one were reading bits that mean something else on this chip.
- **What always worked:** restoring the full factory dump, in both halves. Keep that backup.
- **Suggested retest order:** the retired non-BT board first (nothing to lose), then the V3.9-BT with 89sabers' own config, then a KyberStation export.

## Presets on the SD card

- **All eight runtime verbs are accepted by the V3.9-BT factory firmware.** On 2026-05-17 the seven beyond `builtin` were sent over serial, and a 55-preset deck using them all worked visually. Later docs said only `advanced` and `builtin` were validated; that was too pessimistic. Seven were compared with the app's description on 2026-12-23, on KyberStation firmware, and matched.
- **Write `presets.ini` and `presets.tmp` together.** The firmware prefers whichever its own counter says is newer, so a leftover `.tmp` silently undoes an update.
- **Audio stutter in May was the SD card itself,** fixed by swapping the card, not by reducing presets or converting files.
- **Deck of 2026-09-30:** 10 film and 10 original presets, one complete font each. Feedback: good overall, but some colors should be more saturated. That led to the export color boost.
- **Always check that a font folder exists on the card before writing a preset for it.** Two fonts the gallery assumes weren't there.

## Backups and scripts on macOS

- macOS's `rsync` is openrsync and rejects some common options; `du` and `find` return errors on Spotlight folders. With `set -e -o pipefail`, both made our SD backup stop early while looking fine. After the fix, a full compare matched all 15,017 files.
- A backup isn't done until its files have been compared with the source.

## Code

- **Unit tests can't tell whether ProffieOS accepts generated code.** Several exports had never compiled. CI now runs the real compiler (`scripts/compile-check/`).
- **Our interpreter shared the generator's mistakes.** Both misread the same ProffieOS functions, so previews and tests agreed with each other. Check against ProffieOS source.
- **`localhost` hides base-path bugs.** The live site runs under `/KyberStation`; share links, a shortcut and GIF export only worked at the root.
- **A passing `tail` isn't a passing test run.** Check the exit code of the command itself.
- **A sibling worktree may hold work you think is missing.** Look there before redoing it.

## Not carried over

The May deck generators and reference tables stay on `claude/distracted-elion-f1e01b`: the app now does that job. The vendor email drafts there are private correspondence and don't belong in this public repo.
