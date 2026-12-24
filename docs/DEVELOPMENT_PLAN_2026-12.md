# KyberStation Development Plan — Winter 2026

**Written:** 2026-12-22 · **Owner:** Ken Koller · **Supersedes:** [`DEVELOPMENT_PLAN_2026-09.md`](DEVELOPMENT_PLAN_2026-09.md) (kept for its Phase 1 record and open decisions)

**Inputs:** a second whole-repo pass (code read, 12 web and 12 codegen findings reproduced, generated configs compiled with the real ARM toolchain), plus the lessons collected in [`SESSION_LEARNINGS_2026-12-22.md`](archive/SESSION_LEARNINGS_2026-12-22.md).

---

## What changed our picture

1. **We were flashing the wrong file.** The Proffieboard toolchain writes `ProffieOS.ino.dfu` (with the 1 KiB boot block) and `ProffieOS.ino.iap` (without it). Our guide and scripts used the `.iap`, which can't start on any board. That probably explains all 11 failed V3.9-BT flashes and the "damaged" diagnosis on the older board. The guide, scripts and Flash panel are corrected. **Nothing has been re-flashed yet**, so the app still steers V3.9-BT owners to the SD-card path.
2. **Some exports never compiled.** Unit tests checked the shape of generated code, not whether ProffieOS accepts it. Compiling it for real turned up every two-blade 89sabers export, the Gravity style, dual-mode ignition, and several modulation drivers. CI now compiles generated configs.
3. **Some exports compiled but looked different from the preview.** Hardware Preview shared the same misreadings of ProffieOS as the generator, so the two agreed with each other and not with the saber. ProffieOS's own source is the reference; our interpreter is not.
4. **The SD-card path works in daily use.** A 20-preset deck (10 film, 10 original) went onto the V3.9-BT on 2026-09-30. Feedback: good overall, some colors could be more saturated, and more interest in updating firmware.

---

## Phase 1 — Bench session (Ken, about an hour)

Everything for step 1 is prepared: follow [`BENCH_TEST_BLACKBOARD.md`](BENCH_TEST_BLACKBOARD.md), which also tries a KyberStation export on that board.

> **Done 2026-12-23.** Custom firmware boots on both boards, KyberStation exports included. Step 2 was skipped: the V3.9-BT went straight to our own export and booted it. Step 4 ran on KyberStation firmware, not the factory one. What we learned is in [`SESSION_LEARNINGS_2026-12-24.md`](archive/SESSION_LEARNINGS_2026-12-24.md).

This decides most of what follows. Order matters: start with the board that has nothing to lose.

| Step | Board | Image | What it settles |
|---|---|---|---|
| 1 | Retired V3.9 (non-BT) | The May 18 build that failed, this time with its boot block, then a KyberStation export | Whether the root cause is right, and whether that board was ever damaged |
| 2 | V3.9-BT, after a fresh full backup | 89sabers' own factory config | Whether custom firmware boots on this chassis |
| 3 | V3.9-BT | A KyberStation export | The first unmodified export confirmed on hardware |
| 4 | V3.9-BT | One preset per runtime verb on the SD card | How each verb compares with the preview. All eight were accepted by the firmware in May, but nobody compared them one by one |

- **If step 2 works:** set `customFirmware: 'works'` in the V3.9-BT profile, remove the Flash panel gate, update the compatibility matrix, and lead with "design it, flash it".
- **If step 2 fails:** ST-Link or a stock Proffieboard (~$80) becomes the next question, and the SD-card path stays the headline.

## Phase 2 — Make custom firmware pleasant (if Phase 1 works)

1. **One-click compile (M).** Today the user needs `arduino-cli`. Options, cheapest first: a script that takes an exported `config.h` and does compile, check and flash; then a hosted or GitHub Actions build that returns a `.dfu` the Flash panel can write. The compile check is already the first half of this.
2. **Publish the bundled firmware (S).** The build workflow had never produced a file. It should now; run it, test the output on a board, and commit the images so the Flash panel's "bundled" options stop returning 404.
3. **ProffieOS 8 evaluation (M).** Upstream is at 8.10. Point the compile check at it (`PROFFIEOS_REF=v8.10`) and list what breaks.

## Phase 3 — Features worth building

Ordered by value for the effort.

| Feature | Size | Why |
|---|---|---|
| ~~Edit the deck already on the saber~~ | M | Done 2026-12-22: Card Writer, on the SD-card path. |
| **Per-saber color calibration** | M | The new export color boost is one fixed curve. A short calibration (show a few test colors, pick the closest match) would fit it to a real blade. |
| ~~Preview vs. saber comparison~~ | M | Done 2026-12-22: `scripts/preview-check/run.sh`. Not in CI yet. |
| **Font-aware deck builder** | M | Read the font folders on the card, suggest a font per preset, and block missing ones. |
| ~~Lossless re-import~~ | S–M | Done 2026-12-22: the design travels in a comment. |
| **Presets over Bluetooth** | L | Skips pulling the SD card. Needs the measurements in §9 of [`BLUETOOTH_FEASIBILITY.md`](research/BLUETOOTH_FEASIBILITY.md) first. |

## Phase 4 — Upkeep

- **Web stack upgrade** (L, needs Ken's OK): Next 14 is past end of life.
- **ESLint, Dependabot, CodeQL, strict status checks** (S, needs Ken's OK).
- **Offline support** (S–M): the manifest and service worker aren't wired up in production, though the project calls itself offline-first.

## Decisions waiting on Ken

1. Run the bench session above?
2. Still open from September: the web stack upgrade, ESLint and repo settings, the outside-PR policy, and cleaning up old worktrees and branches.

## Working rules we learned the hard way

- **Check generated code against ProffieOS source, then compile it.** Our interpreter can't be the only judge.
- **Before blaming a board, check the bytes.** `prepare-image.sh` does this now.
- **A backup must be compared file by file before it counts.** The SD backup script failed silently twice.
- **Test the deployed address, not only localhost.** The site lives under `/KyberStation`; several links only worked at the root.
