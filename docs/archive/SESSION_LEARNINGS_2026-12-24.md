# What the release sessions taught us (22 to 24 December 2026)

Collected while closing the sessions behind version 0.24.0. How the code fits together now is in the "Current State" section of [`CLAUDE.md`](../../CLAUDE.md); this page holds what isn't obvious from the code. Earlier lessons: [`SESSION_LEARNINGS_2026-12-22.md`](SESSION_LEARNINGS_2026-12-22.md).

## On the saber

- **Custom firmware works on both bench boards** (89sabers V3.9 and V3.9-BT) with the complete `.dfu` file. Eleven designs were confirmed in the hilt on each, later a deck of 30 on the V3.9-BT.
- **`dfu-util` can hang after the board restarts** (its last line is about `dfuMANIFEST`). The flash is complete by then: press Ctrl-C and ask the saber for `version`, which shows the install date.
- **The green LED says nothing about DFU mode.** `dfu-util -l` does.
- **While the Mac has the saber's card mounted ("NO NAME"), the firmware can't use it.** Preset changes over serial are refused with "SD card is busy", and `check-deck.py` won't start. Eject the card first. If the saber then stops answering, unplug it and plug it back in.
- **The card takes up to a minute to appear** after plugging in.
- **macOS may ask whether to allow the accessory.** Until someone answers, the serial port stays silent.
- **Sound cutting out was the SD card:** 3 of 24 light-ups with one card, none of 24 with another, same board and firmware. Try another card before looking at the code.
- **The saber only loads a `presets.ini` whose first line is the install time of the firmware it runs.** Any other is ignored and the built-in designs show, so a card deck made for the factory firmware does nothing under ours.
- **Check that every font makes a sound of its own.** One folder gave nothing, and the design silently played the shared sounds.

## Card presets

- Seven of the eight verbs looked in the hilt as the app describes them ([log](../../scripts/hardware-test/bench-logs/verb-bench-2026-12-23.md)). That was on KyberStation firmware; the factory firmware runs the same ProffieOS style code but wasn't compared. `builtin` can't be compared: it points at whatever the firmware contains.
- **Aurora looks nearly one solid color,** because its verb follows the sound level.
- **Darksaber: white should cover about half the blade** (compared in code, not on a saber) where the editor shows a thin white edge. The verb has only three color stops. The other choice is a plain dark blade; nobody has decided.

## ProffieOS 7.12

- **Don't name an effect in `TimeSinceEffect<…>`, `WavLen<…>` or `EffectPosition<…>`.** They compare with memory nobody has set, so they can miss the effect. Use `Trigger<>`, or the empty form inside a `TransitionEffectL`.
- **`ClampF` doesn't compile around a bare sensor or time value.**
- **A layer's opacity even one step below 0 shows a wrong color.** Round slopes toward zero.
- **"You hold still" is true from the start,** until the first movement: its timer begins at 0. Read from the code, not seen on a saber.
- **Missing sounds have fixed stand-ins:** stab plays clash; melt tries drag, then lockup; lightning block plays lockup. Force has none and stays silent.

## Checking

- **A full swing in the preview is 500 degrees per second.** A look set to need more never gets there in the app, but can on a saber.
- **The comparison with ProffieOS plays no sudden acceleration,** so shakes and twist flicks are judged only by our own interpreter.

- **A test of something random must play it many times.** The Crackle test judged one play and failed 5 times in 36 without a bug. The same goes for the comparison with ProffieOS: repeat a design that differs before calling it wrong. Of 36 that differed once, 35 were chance.
- **Limits show the last digit.** ProffieOS cuts the battery level off to a whole number and the preview rounded it, so a design with its limit at exactly 60% showed the other color.
- **Links that work on `localhost` can be dead on the public site.** The footer's were, on every page. `scripts/check-site-links.mjs` follows them all after a build with the public path.
- **Ask what a visitor loses.** Opening a preset used to replace the LED count and button layout along with the look, so an export could be for the wrong blade.

## Working in several sessions

- **An old handoff prompt can restart a solved problem.** A prompt from May sent a December session off to test a theory about a fault that was already fixed. Put the outcome at the top of the old document the day it changes.
- **Say who is using the saber.** Two sessions sent serial commands to the same board; even reading can cut off the other's reply.
- **Tell a helper which commit it starts from and whether that commit is green.** Two spent time proving that 37 failing tests weren't theirs.
- **Give each helper its own scratch folder.** Four reported files overwritten by another.
- **New presets reach no gallery shelf by themselves.** The picks are by hand in `apps/web/lib/galleryShelves.ts`.
- **One owner per screen.** Two sessions were about to build the same step of the release plan. The second one looked at the first one's branch and stopped.
- **Before removing a worktree, look at the files Git ignores.** They hold firmware backups and are deleted with it.
