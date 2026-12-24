# Hardware Compatibility Matrix

> **89sabers V3.9-BT owners:** custom firmware works on this chassis (confirmed 2026-12-23), but **runtime presets (SD card)** are easier and keep the factory firmware. The earlier failures came from flashing a file without a boot block ([FLASH_GUIDE §11](FLASH_GUIDE.md#11-vendor-customized-boards)). Take a full backup before any flash.
>
> **Status (2026-12-23):** KyberStation `config.h` exports are confirmed on two sabers, the 89sabers V3.9 and V3.9-BT (one board of each). No stock Hubbe board and no other maker's saber has been tested (see [Honesty layer](#honesty-layer)).
>
> **Not tried on any saber yet:** layers, reactions, phases, routing, ignitions you build yourself, the newer ignitions and effect looks, Live code, and the newest original presets. They compile for the real chip and are compared with ProffieOS's own classes on a computer.
>
> Sabers built by a shop need either a **vendor chassis profile** (so codegen targets their pin map / blade count / prop defines) or a **factory config import** (so KyberStation preserves the vendor's `config.h` and only swaps the `presets[]` array).
>
> For the **runtime presets** path (drop `presets.ini` on the SD card, no firmware flash), other sabers may work too: a ProffieOS 7.x saber that ships with `SAVE_PRESET` and the stock parser styles should accept KyberStation preset lists. Only the 89sabers V3.9-BT has been confirmed (2026-05-16, PR #325 + #331).
>
> Architectural plan for closing the compile-flash gap is in [`docs/research/HARDWARE_COMPATIBILITY_STRATEGY.md`](research/HARDWARE_COMPATIBILITY_STRATEGY.md). Test plan for runtime presets is in [`docs/research/RUNTIME_PRESETS_HARDWARE_TEST_PLAN.md`](research/RUNTIME_PRESETS_HARDWARE_TEST_PLAN.md).

This page is the **public compatibility matrix**: which vendor chassis have been tested, by which path, and what's known to work or not. Tried a saber that isn't here? [Tell us](#how-to-add-a-chassis).

---

## What "works" actually means here

KyberStation has four ways to a real saber with a Proffieboard. A chassis can be "supported" via any combination of them; the matrix below makes that explicit:

| Path | What it produces | When to use |
|---|---|---|
| **Compile + flash (default)** | Full `config.h` → `arduino-cli` → `dfu-util` | Stock Proffieboard (not tried yet) from Hubbe, or DIY builds where you know the pin map. **Requires a vendor profile** for vendor chassis. |
| **Vendor profile + compile + flash** | Same as above, but with chassis-specific `BladeConfig`, prop defines, pin map baked in | Vendor sabers we've profiled: 89sabers V3.9 and V3.9-BT (both confirmed), and Sabertrio Standard (incomplete, never tried). |
| **Custom-paste + compile + flash** | User pastes their factory `config.h` once; KyberStation preserves `CONFIG_TOP` + `BladeConfig` + prop defines verbatim and emits only the `presets[]` array | Any vendor we haven't profiled. It keeps the maker's wiring and settings and only swaps the presets. Never tried on a saber. |
| **Runtime presets (SD card)** | `presets.ini` written to SD card; firmware unchanged | Sabers whose firmware has `SAVE_PRESET`. No flashing. Confirmed on the 89sabers V3.9-BT only. It carries colors and timing, and leaves out how a blade moves and reacts. |

The "Recommended path" column in the matrix below names the way we would start with. Only the rows marked ✅ are known to work.

---

## Compatibility matrix

> **Reading the matrix.** ✅ = bench-confirmed boot or runtime accept. ❌ = empirically known to fail. ⚠ = partial (works with documented caveat). **TBD** = no test board yet; please [report](#how-to-add-a-chassis) if you have one. Dates reference session recaps in [`docs/archive/`](archive/) or PRs in the [GitHub history](https://github.com/kenkoller/KyberStation/pulls?q=is%3Apr+is%3Aclosed).

| Vendor / Chassis | ProffieOS version | KyberStation default config works? | Known config delta | Recommended path | Last tested | Notes |
|---|---|---|---|---|---|---|
| **89sabers V3.9-BT (Feasycom BT module)** | 7.12 | ✅ **compile + flash** — a KyberStation `config.h` from the vendor profile boots and all 11 test presets worked in the hilt, including the seven motion styles; a deck of 30 designs was approved the same day. ✅ **runtime presets** — bench-validated 2026-05-16 to 05-19 and with a 20-preset deck since 2026-09-30. Seven of the eight ready-made looks were compared with the app's description on 2026-12-23, on KyberStation firmware, and matched | `NUM_BLADES=2`, 128 LED main + 30 LED crystal chamber, `ORIENTATION USB_TOWARDS_BLADE`, `ENABLE_SERIAL`, Fett263 gesture suite. The profile leaves out Bluetooth names and passwords | **Runtime presets (SD card)**: easier, keeps the factory firmware. **Vendor profile + compile + flash** for motion styles | 2026-12-23 | Flash `ProffieOS.ino.dfu`, never `.iap`: the 11 failed builds of May 2026 had no boot block. Back up both flash banks first. App control over Bluetooth is untested after a flash. For runtime presets, write **both** `presets.ini` and `presets.tmp`, or a stale `.tmp` silently reverts the deck. |
| **Sabertrio Standard (V2)** | 7.x (`s3button_config.h`) | ⚠ partial — profile exists as `experimental` stub but emits only the primary 115-LED blade. Sabertrio chassis also wire 2 side blades (Krosgaard variants) + a CreeXPE2 activation-switch LED that KyberStation Phase 1 cannot emit. Vendor-specific prop file `s3button_config.h` is NOT in stock ProffieOS. | `NUM_BLADES=4` actual (KyberStation emits 1), `BLADE_DETECT_PIN 17` (KyberStation doesn't model blade-detect), `SHARED_POWER_PINS`, custom prop file | **Custom-paste** for full chassis fidelity. Vendor profile is a starting reference only. | Not bench-tested (profile shipped 2026-05-07, [PR #321](https://github.com/kenkoller/KyberStation/pull/321)) | Sourced from Ricapar's third-party [`sabertrio-proffie`](https://github.com/Ricapar/sabertrio-proffie) repo. Profile shipped as experimental; users with real Sabertrio sabers should switch to **Custom · Paste your config.h** instead. |
| **89sabers V3.9 (non-BT)** | 7.12 | ✅ **compile + flash** — a KyberStation `config.h` built from the vendor profile boots, plays sound, lights the main blade and crystal chamber, and reads both buttons. 11 presets tried with a blade, including the seven motion styles. | `NUM_BLADES=2`, 128 LED main + 30 LED crystal chamber, `ORIENTATION USB_TOWARDS_BLADE`, full Fett263 gesture suite | **Vendor profile + compile + flash** (`ProffieOS.ino.dfu`, never `.iap`) | 2026-12-23 | One board tested. The audio stutter heard at first came from a slow SD card; another card fixed it. The profile's tap force is 4.5 G, which felt too hard; the Tap force setting lowers it. |
| **Stock Proffieboard V3.9 (Hubbe direct)** | Any 7.x | TBD — no test board yet. KyberStation defaults assume stock single-blade Proffieboard topology (`NUM_BLADES=1`, 144 LED, pins 2+3, stock Fett263 prop). | None expected (this is what KyberStation defaults target) | **Compile + flash (default)** | Not bench-tested as of 2026-05-17 | This is the board KyberStation's defaults are designed for. Its files compile, nothing more is known. If you have a stock board from [fredrik.hubbe.net](https://fredrik.hubbe.net/lightsaber/v3/) or assembled your own and have flashed a KyberStation export successfully, please file a hardware report. It is the row we would most like to confirm. |
| **Stock Proffieboard V2.2 (Hubbe direct)** | Any 7.x | TBD — no test board yet. Same KyberStation defaults; fqbn flips to `ProffieboardV2-L433CC`. | Flash workflow swaps fqbn to `proffieboard:stm32l4:ProffieboardV2-L433CC:dosfs=sdspi,usb=cdc_msc` and backs up 262144 bytes (vs 524288 on V3). See [FLASH_GUIDE.md §7](FLASH_GUIDE.md#7--mandatory-back-up-your-existing-firmware). | **Compile + flash (default)** | Not bench-tested | V2 boards have 256 KiB flash vs V3's 512 KiB, so fewer presets fit. Files for a V2 compile, routing included. |
| **89sabers Kylo crossguard** | 7.x | TBD — no test board, no profile yet | `NUM_BLADES=3`, 144 + 26 + 26 LED layout, pins 2+3, 1, 4 (three blades total) | Once profile lands: **vendor profile + compile + flash** | Not tested | Documented in [`HARDWARE_COMPATIBILITY_STRATEGY.md`](research/HARDWARE_COMPATIBILITY_STRATEGY.md) §1 as a target for the v0.18+ profile expansion. |
| **KR Sabers V3** | 7.x | TBD — no test board, no profile yet | Not known | **Custom-paste** (until profile lands) | Not tested | Same warning as 89sabers — don't touch Option Bytes, and keep a full backup. |
| **Saberbay V3** | 7.x | TBD — no test board, no profile yet | Not known | **Custom-paste** (until profile lands) | Not tested | Same warning as 89sabers — don't touch Option Bytes, and keep a full backup. |
| **Vader's Vault / Goth-3** | 7.x | TBD — no test board, no profile yet | Not known. We were told DFU mode is entered by holding **AUX** while plugging in USB — see [`FLASH_GUIDE.md §6`](FLASH_GUIDE.md#6-enter-dfu-mode). | **Custom-paste** (until profile lands) | Not tested | |
| **Other vendor chassis (Electrum, SaberMach, etc.)** | varies | TBD — the defaults probably don't fit; every shop wires its sabers its own way | Not known | **Custom-paste** until profile lands, or **runtime presets** if the chassis ships `SAVE_PRESET` | Not tested | |

### A note on the original 89sabers V3.9 (non-BT) bench board

The original 89sabers V3.9 (non-BT) board used for early hardware validation stopped running application firmware after a 2026-04-29 Option Byte experiment and was retired 2026-05-01, replaced by the V3.9-BT board (above). It was never damaged: the images written to it had no boot block. It passed a full test on 2026-12-23. Forensic backups live in `backups/89sabers-firmware-recovery-2026-04-30/` and `backups/89sabers-blackboard-2026-05-18/` (outside the repo).

---

## How to add a chassis

If you've tested KyberStation against a chassis that isn't in the matrix above — or you want to flip a TBD row to ✅ / ❌ — please file a [hardware report](https://github.com/kenkoller/KyberStation/issues/new?template=hardware_report.md). We don't take outside pull requests yet, so we add the row for you.

**What to include:**

1. **Which saber:** maker, model, board version, and when you bought it.
2. **The boot log from your saber.** Capture per the [`FLASH_GUIDE.md` boot-diagnostic workflow](FLASH_GUIDE.md#9-if-the-flash-fails--capture-boot-logs) — attach `screen /dev/cu.usbmodem* 115200` to the chip, reset the board, and capture the first ~5 seconds of init output. If the flash succeeded, paste the `version` / `pli` output instead.
3. **The diff against KyberStation defaults** (or the matrix's listed config delta). For a vendor chassis, this is usually `NUM_BLADES`, blade pin assignments, prop defines, orientation, BT-related defines. If you used **Custom · Paste your config.h**, attach a sanitized version of your factory config (strip out anything identifying like personal preset names if you prefer).
4. **Which path you used** — `compile + flash` (default), vendor profile, custom-paste, or runtime presets.
5. **Your environment** — OS (macOS / Linux / Windows + WSL or native), browser (if you used the runtime presets export), `arduino-cli version`, ProffieOS git tag.

**For a new vendor profile** (so others can pick your saber in the app), attach the maker's `config.h` to the report if you may share it. See [`HARDWARE_COMPATIBILITY_STRATEGY.md` §4](research/HARDWARE_COMPATIBILITY_STRATEGY.md#4-the-architecture--hardware-profiles-as-first-class-data) for how profiles work and [`packages/hardware-profiles/src/profiles/`](../packages/hardware-profiles/src/profiles/) for the ones we have.

---

## Honesty layer

A few realities to set expectations:

- **Runtime presets are the easier way, on the one saber where they are confirmed.** They write `presets.ini` to the SD card and leave the firmware alone. That is the 89sabers V3.9-BT. Other sabers with `SAVE_PRESET` in their firmware may take them too, but nobody has tried.
- **The compile-flash path is confirmed on two boards only.** It was closed for two 89sabers boards on 2026-12-23. Every other chassis is still unconfirmed, stock Proffieboards included. We compile a range of generated configs against ProffieOS 7.12 on every change. Compiling is not testing.
- **Recovery works — if you took the backup.** The V3.9-BT came back every time from a full `dfu-util` backup taken before the flash (that backup covers both flash banks, and it needs both). The mandatory backup step in [`FLASH_GUIDE.md §7`](FLASH_GUIDE.md#7--mandatory-back-up-your-existing-firmware) is your way back. Do not skip it.
- **Xenopixel, CFX, Golden Harvest and Verso are not in this list.** Xenopixel V3 gets files for its SD card that nobody has tried on a real one. The others get notes to copy from, not a file they can read.
- **This is a hobby project.** Compatibility data is added as people report it. If your chassis isn't covered, that's a gap in our test coverage, not a statement that KyberStation can't support it — it just hasn't been tested yet.

---

## See also

- [`POST_LAUNCH_BACKLOG.md`](POST_LAUNCH_BACKLOG.md) — overall roadmap; Hardware Profiles MVP is item 5 in the "Recommended next sequence."
- [`docs/research/HARDWARE_COMPATIBILITY_STRATEGY.md`](research/HARDWARE_COMPATIBILITY_STRATEGY.md) — architectural plan for Hardware Profiles v0.17 / Factory Config Import v0.18 / Diagnostic workflow v0.19.
- [`docs/research/RUNTIME_PRESETS_HARDWARE_TEST_PLAN.md`](research/RUNTIME_PRESETS_HARDWARE_TEST_PLAN.md) — the bench test plan you can follow on your own saber to validate Phase A + Phase C runtime presets.
- [`FLASH_GUIDE.md`](FLASH_GUIDE.md) — end-to-end compile-flash workflow with mandatory backup + recovery.
- [`HARDWARE_FIDELITY_PRINCIPLE.md`](HARDWARE_FIDELITY_PRINCIPLE.md) — the north star for engine + codegen architectural decisions and the 16-bit RGB smoking-gun audit history.
- [`BOARD_COMPATIBILITY_ROADMAP.md`](BOARD_COMPATIBILITY_ROADMAP.md) — board-family (Proffieboard / CFX / GHv3 / Xenopixel / Verso) export-format roadmap. This page is the chassis-level (vendor / model) compatibility matrix; that page is the board-family-level export-path roadmap. They complement each other.
- [`docs/archive/SESSION_2026-05-14_V39BT_BENCH.md`](archive/SESSION_2026-05-14_V39BT_BENCH.md) — the 89sabers V3.9-BT compile+flash failure analysis that motivated this matrix.
