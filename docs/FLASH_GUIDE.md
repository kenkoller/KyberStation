# Flashing Your Saber — KyberStation FLASH_GUIDE

> **KyberStation v1.0 is a design tool first.** This guide walks you through compiling and flashing a KyberStation-generated config to a Proffieboard using the `dfu-util` command-line workflow. The in-browser WebUSB FlashPanel is **experimental** in v1.0 — see [§10](#10-the-webusb-flashpanel-is-experimental) below.

> **Audience:** Proffieboard owners on macOS, Linux, or Windows (WSL or MSYS2). You'll spend ~10 minutes the first time you set this up. After that, every reflash is two commands.

---

> **Corrected 2026-12.** Earlier versions of this guide told you to flash `ProffieOS.ino.iap`. That file has no boot block, so a board flashed that way will not start. If you followed the old steps and your saber went dark, it is very likely fine: re-enter DFU mode and flash the `.dfu` file as described in [§8](#8-flash), or restore your backup ([§12](#12-recovery--restoring-from-backup)). The corrected steps match what the Arduino uploader does, and they worked on our two bench boards, an 89sabers V3.9 and an 89sabers V3.9-BT, on 2026-12-23.

---

## TL;DR — the entire workflow in one block

```bash
# One-time setup (macOS shown; Linux/Windows notes below)
brew install dfu-util arduino-cli
arduino-cli core install --additional-urls \
  https://profezzorn.github.io/arduino-proffieboard/package_proffieboard_index.json \
  proffieboard:stm32l4
git clone https://github.com/profezzorn/ProffieOS.git ~/ProffieOS

# Every time you want to flash a new config:
# 1. Export config.h from KyberStation OUTPUT panel
# 2. Drop it into ~/ProffieOS/config/my-config.h
# 3. Edit ~/ProffieOS/ProffieOS.ino — point CONFIG_FILE at "config/my-config.h"
# 4. Compile
arduino-cli compile \
  --fqbn 'proffieboard:stm32l4:ProffieboardV3-L452RE:dosfs=sdmmc1,usb=cdc_msc' \
  --output-dir /tmp/proffie-build \
  ~/ProffieOS/ProffieOS.ino

# 5. Drop the 16-byte DFU suffix from ProffieOS.ino.dfu (NOT the .iap: see §8)
SIZE=$(wc -c < /tmp/proffie-build/ProffieOS.ino.dfu)
head -c $((SIZE - 16)) /tmp/proffie-build/ProffieOS.ino.dfu \
  > /tmp/proffie-build/firmware.bin

# 6. Enter DFU mode on the saber (vendor button combo — see §6)
# 7. BACK UP YOUR EXISTING FIRMWARE (DO NOT SKIP THIS — see §7)
dfu-util -d 0x0483:0xdf11 -a 0 -U ~/my-saber-backup.bin -s 0x08000000:524288

# 8. Flash your new firmware
dfu-util -d 0x0483:0xdf11 -a 0 -s 0x08000000:leave \
  -D /tmp/proffie-build/firmware.bin
```

If the new firmware doesn't boot, jump to [§12 Recovery](#12-recovery--restoring-from-backup) and flash the backup. To diagnose *why* it didn't boot before reflashing (e.g. so you can file a useful bug report), see [§9 If the flash fails — capture boot logs](#9-if-the-flash-fails--capture-boot-logs) first.

---

## Contents

1. [Prerequisites](#1-prerequisites)
2. [Install `dfu-util` and `arduino-cli`](#2-install-dfu-util-and-arduino-cli)
3. [Get the ProffieOS source](#3-get-the-proffieos-source)
4. [Generate your config from KyberStation](#4-generate-your-config-from-kyberstation)
5. [Compile](#5-compile)
6. [Enter DFU mode](#6-enter-dfu-mode)
7. [⚠ Mandatory: back up your existing firmware](#7--mandatory-back-up-your-existing-firmware)
8. [Flash](#8-flash)
9. [If the flash fails — capture boot logs](#9-if-the-flash-fails--capture-boot-logs)
10. [The WebUSB FlashPanel is experimental](#10-the-webusb-flashpanel-is-experimental)
11. [Vendor-customized boards (89sabers, KR, Saberbay, etc.)](#11-vendor-customized-boards)
12. [Recovery — restoring from backup](#12-recovery--restoring-from-backup)
13. [Troubleshooting](#13-troubleshooting)
14. [FAQ](#14-faq)

---

## 1. Prerequisites

- A Proffieboard (V2 or V3). KyberStation generates configs targeting **ProffieOS 7.x**.
- A USB-C or USB-micro cable that carries data (not just power).
- macOS, Linux, or Windows. WSL2 or MSYS2 work fine on Windows.
- ~150 MB of disk for the ProffieOS source + Proffieboard board package.
- Comfort with a terminal. If `cd ~/Downloads` and `which python3` are familiar, you're set.

If any of those make you uneasy: **don't flash today.** Read this guide end to end first. Skim [§7 backup](#7--mandatory-back-up-your-existing-firmware) and [§12 recovery](#12-recovery--restoring-from-backup) — those two steps are the safety net.

---

## 2. Install `dfu-util` and `arduino-cli`

### macOS

```bash
brew install dfu-util arduino-cli
```

### Linux (Ubuntu/Debian)

```bash
sudo apt update
sudo apt install dfu-util
# arduino-cli — install via official script:
curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh | sh
sudo mv bin/arduino-cli /usr/local/bin/
```

You'll also need a udev rule so `dfu-util` can talk to the board without `sudo`:

```bash
sudo tee /etc/udev/rules.d/49-stm32-dfu.rules <<'EOF'
SUBSYSTEMS=="usb", ATTRS{idVendor}=="0483", ATTRS{idProduct}=="df11", MODE="0666"
EOF
sudo udevadm control --reload-rules
sudo udevadm trigger
```

### Windows

- **dfu-util:** download from [dfu-util.sourceforge.net](http://dfu-util.sourceforge.net/) and add the directory to your `PATH`. You'll also need to install [Zadig](https://zadig.akeo.ie/) and switch the **STM32 BOOTLOADER** device's driver from `STTub30` to `WinUSB`.
- **arduino-cli:** download from [github.com/arduino/arduino-cli/releases](https://github.com/arduino/arduino-cli/releases) and add to `PATH`.
- Easier path: install [WSL2 with Ubuntu](https://learn.microsoft.com/en-us/windows/wsl/install) and follow the Linux instructions above.

### Install the Proffieboard board package

```bash
arduino-cli core update-index --additional-urls \
  https://profezzorn.github.io/arduino-proffieboard/package_proffieboard_index.json
arduino-cli core install --additional-urls \
  https://profezzorn.github.io/arduino-proffieboard/package_proffieboard_index.json \
  proffieboard:stm32l4
```

Verify both tools work:

```bash
dfu-util --version    # expect "dfu-util 0.11" or similar
arduino-cli version   # expect "Version: 1.x.x"
```

---

## 3. Get the ProffieOS source

KyberStation generates a `config.h` that drops into the ProffieOS source tree. You compile that source against your config.

```bash
git clone https://github.com/profezzorn/ProffieOS.git ~/ProffieOS
cd ~/ProffieOS
git checkout v7.14   # or the latest stable tag from the ProffieOS repo
```

KyberStation's codegen targets ProffieOS 7.x. Newer 7.x point releases should work; if a future ProffieOS API breaks compilation, file an issue at [github.com/kenkoller/KyberStation/issues](https://github.com/kenkoller/KyberStation/issues/new?template=bug_report.md).

---

## 4. Generate your config from KyberStation

1. In the KyberStation editor, design your saber.
2. Confirm the **CHASSIS** chip in the StatusBar shows your hardware vendor + model (e.g. `89SABERS · V3.9`). If it shows `NOT SET` in amber, click it and pick your chassis. Without this, codegen falls back to stock-Proffieboard defaults that won't boot on vendor hardware.
   - **Vendor not listed?** Click the chip, then choose **CUSTOM · Paste your config.h**. Paste your factory `config.h` (the one your saber came with, or the one your vendor distributes). KyberStation will preserve everything except the `Preset presets[]` array on export — your `CONFIG_TOP` defines, `BladeConfig`, prop file, and BLE settings ship verbatim, and only the presets get swapped to what you designed in the editor. This is the safe-by-default path for Sabertrio, KR Sabers, Saberbay, Vader's Vault, Electrum, DIY builds, and anything else we don't yet profile.
3. Open the **OUTPUT** panel (left sidebar → OUTPUT, or `⌘4` / `Ctrl+4`).
4. Click **Download config.h**. If you haven't picked a chassis yet, KyberStation will open the picker before downloading.

> **Known v1.0 limitation:** in **single-preset mode**, the OUTPUT panel currently exports a style snippet only, not a full `config.h`. To get a complete config, add at least one entry to the preset list (My Saber → Card Preset Composer) before exporting. This is tracked as a post-launch fix.

Save the downloaded file to `~/ProffieOS/config/my-saber.h`.

Then edit `~/ProffieOS/ProffieOS.ino` and change the `CONFIG_FILE` line near the top:

```cpp
// Was: #define CONFIG_FILE "config/default_proffieboard_config.h"
#define CONFIG_FILE "config/my-saber.h"
```

---

## 5. Compile

```bash
arduino-cli compile \
  --fqbn 'proffieboard:stm32l4:ProffieboardV3-L452RE:dosfs=sdmmc1,usb=cdc_msc' \
  --output-dir /tmp/proffie-build \
  ~/ProffieOS/ProffieOS.ino
```

For a Proffieboard V2 board, use `ProffieboardV2-L433CC:dosfs=sdspi` in place of `ProffieboardV3-L452RE:dosfs=sdmmc1` (V2 reads its SD card over SPI, and the compiler rejects `sdmmc1` there).

You should see something like:

```
Sketch uses 213484 bytes (40%) of program storage space. Maximum is 524288 bytes.
```

If compile fails: that's a code/config issue, not a flash issue. Most likely your KyberStation config references a feature that requires a specific ProffieOS version, or references a board capability your fqbn doesn't have. Read the error, fix the cause, recompile.

---

## 6. Enter DFU mode

You need the saber's STM32 chip to come up as `0483:df11` (the STMicro DFU bootloader) before `dfu-util` can talk to it.

There are two ways in. Try them in order:

### Method A — Vendor button combo (recommended for assembled sabers)

The button combo varies by saber vendor. Common combos:

| Vendor | Combo |
|---|---|
| 89sabers | Hold **POWER + AUX** while plugging in USB |
| Saberbay | Hold **POWER + AUX** while plugging in USB |
| KR Sabers | Hold **POWER + AUX** while plugging in USB |
| Goth-3 / Vader's Vault | Hold **AUX** while plugging in USB |
| DIY / bare board | See Method B |

**If your saber has a battery installed:** unplug USB, hold the combo, then plug USB back in. Some vendors require you to also have the board powered down first; if the combo doesn't trigger DFU, fully shut the saber down (long-press POWER) and try again.

### Method B — On-board buttons (DIY or bare-board access)

The Proffieboard has two buttons labeled **BOOT** (SW1) and **RESET** (SW2). The reliable sequence on a powered board is:

1. Hold **BOOT**.
2. Tap **RESET** (release immediately).
3. Release **BOOT**.

If the board is fully powered off (no battery, no USB), the older "unplug, hold BOOT, replug" works too — but on a battery-powered live board the BOOT0 pin doesn't get resampled unless you reset, so use the BOOT-then-RESET sequence above.

### Verify

```bash
dfu-util -l
```

You should see a line like:

```
Found DFU: [0483:df11] ver=2200, devnum=18, cfg=1, intf=0,
  path="20-1", alt=0, name="@Internal Flash  /0x08000000/256*02Kg",
  serial="3068386F3034"
```

That's the STMicro ROM bootloader, ready to accept a DFU upload. If you don't see it, the button combo didn't take — try again.

---

## 7. ⚠ Mandatory: back up your existing firmware

> **DO NOT SKIP THIS STEP.** This single command turns "I just bricked my saber" into "I just lost 30 seconds." If your new firmware doesn't boot for any reason — bug in the config, vendor option-byte mismatch, board variant we haven't tested — you'll restore from this backup and the saber will be back where it started.

Before flashing **anything new**, dump the current firmware to a file:

### V3 (512 KiB / Proffieboard V3.9, V3 Lite)

```bash
dfu-util -d 0x0483:0xdf11 -a 0 -U ~/my-saber-backup-$(date +%Y%m%d).bin \
  -s 0x08000000:524288
```

### V2 (256 KiB / Proffieboard V2.2)

```bash
dfu-util -d 0x0483:0xdf11 -a 0 -U ~/my-saber-backup-$(date +%Y%m%d).bin \
  -s 0x08000000:262144
```

You should see something like:

```
Upload    [=========================] 100%       524288 bytes
Upload done.
```

**Verify the file:**

```bash
ls -la ~/my-saber-backup-*.bin
# Expect ~524288 bytes (V3) or ~262144 bytes (V2). Anything zero-byte = failed dump.
```

**Store this somewhere safe** — same folder as your config, a Dropbox/iCloud sync folder, a tagged Git repo, whatever you'll be able to find in 6 months. If your saber came from a vendor with a custom bootloader (89sabers, KR, Saberbay), this backup is **the only copy** of that bootloader you control. Don't lose it.

> **Vendor-customized boards have a second alternate.** If your saber came pre-flashed by a vendor, run `dfu-util -l` and look for `alt=1` (Option Bytes). You never need to write to it to flash ProffieOS. Read [§11](#11-vendor-customized-boards) before flashing those boards.

---

## 8. Flash

A compile leaves two firmware files in the output folder. **Use the `.dfu` one:**

| File | Contents | Flash it? |
|---|---|---|
| `ProffieOS.ino.dfu` | 1 KiB boot block + ProffieOS | **Yes**, at `0x08000000` |
| `ProffieOS.ino.iap` | ProffieOS only, built to sit *after* the boot block | **No.** Written to `0x08000000` it erases the boot block and the saber won't start |

The file ends in a 16-byte suffix naming Proffieboard's own USB ID, which `dfu-util` rejects when talking to the chip's built-in bootloader, so drop those bytes first:

```bash
SIZE=$(wc -c < /tmp/proffie-build/ProffieOS.ino.dfu)
head -c $((SIZE - 16)) /tmp/proffie-build/ProffieOS.ino.dfu \
  > /tmp/proffie-build/firmware.bin
```

If you have this repo checked out, [`scripts/hardware-test/prepare-image.sh`](../scripts/hardware-test/prepare-image.sh) does the same and refuses a file that can't boot.

Flash it:

```bash
dfu-util -d 0x0483:0xdf11 -a 0 -s 0x08000000:leave \
  -D /tmp/proffie-build/firmware.bin
```

The `:leave` suffix on the address tells the bootloader to exit DFU mode and start the new firmware after the write completes.

You should see:

```
Download    [=========================] 100%       213484 bytes
Download done.
File downloaded successfully
Transitioning to dfuMANIFEST state
```

Then the saber should restart, the LEDs should respond, and the audio should announce your active font (or "font not found"/"SD card not found" if the SD isn't seated).

If the saber does **not** boot — LEDs dark, no audio, USB does not re-enumerate — you have two options:

- **Just want your saber working again?** Skip straight to [§12 Recovery](#12-recovery--restoring-from-backup) and flash your backup.
- **Want to know *why* it didn't boot** (so you can fix the config, file a useful bug report, or update the [hardware compatibility matrix](HARDWARE_COMPATIBILITY.md))? Capture the boot log first — see [§9](#9-if-the-flash-fails--capture-boot-logs) — then recover.

---

## 9. If the flash fails — capture boot logs

When a fresh flash produces a saber that won't boot — LEDs dark, no audio, USB doesn't re-enumerate as a CDC device, or the chip falls back to DFU mode within seconds of leaving the bootloader — the most useful thing you can do (before reflashing your backup) is **capture the ProffieOS init log over USB serial**. The chip is alive long enough to print some output even when init crashes; that output usually identifies the exact failure.

A boot log makes the difference between "my flash failed" (which is unactionable) and "my flash failed at the `WS281XBlade::Setup()` step on a 89sabers V3.9-BT" (which is actionable). KyberStation maintainers can use the log to diagnose your issue from a GitHub issue without needing physical access to your chassis.

### When to use this

Capture a boot log any time:

- You flash a KyberStation export and the saber doesn't come up.
- The saber boots once and then immediately falls back to DFU mode (visible as `0483:df11` re-appearing in `dfu-util -l`).
- The saber boots but immediately crashes / reboots in a loop.
- You flash a *vendor* chassis (89sabers, KR, Saberbay, Sabertrio, Vader's Vault, Electrum) for the first time — even if it works, the boot log confirms which prop file, blade count, and ProffieOS version are actually running.

You don't need this for an SD-card or font issue (the saber boots, you just see "font not found"). Those are diagnosed differently — see [§13 Troubleshooting](#13-troubleshooting).

### How to attach serial

ProffieOS prints init progress over USB CDC at 115200 8N1. Connect a serial terminal before resetting the board so you catch the first few seconds of output.

#### macOS

```bash
# Find the device — boards enumerate as /dev/cu.usbmodem* (note: cu, not tty)
ls /dev/cu.usbmodem*

# Attach screen at 115200 baud
screen /dev/cu.usbmodem* 115200
```

If `ls /dev/cu.usbmodem*` returns nothing, the chip isn't enumerating as a serial device — that itself is a useful data point (init crashed before USB CDC came up). Note it in your bug report.

The KyberStation repo includes [`scripts/hardware-test/proffie-serial.sh`](../scripts/hardware-test/proffie-serial.sh) as a one-shot alternative: it auto-detects the port, sends a single command, captures ~1.5 seconds of response, and exits. Useful for `version` / `pli` checks after the saber is healthy, but for boot-log capture you want the always-attached behavior of `screen`.

#### Linux

```bash
# Find the device — typically /dev/ttyUSB0 or /dev/ttyACM0 depending on distro + udev
ls /dev/ttyUSB* /dev/ttyACM*

# Attach screen at 115200 baud (substitute the actual device)
screen /dev/ttyACM0 115200
```

If your user can't open the device without `sudo`, you're missing the udev rule from [§2](#2-install-dfu-util-and-arduino-cli). The same rule that makes `dfu-util` work without `sudo` also handles the CDC serial side.

#### Windows

- **Native:** download [PuTTY](https://www.putty.org/), pick **Serial** as the connection type, set the serial line to the `COM` port from Device Manager (look under **Ports (COM & LPT)** → **STMicroelectronics Virtual COM Port** or similar), speed 115200, then connect.
- **Arduino IDE:** if you already have Arduino IDE installed, **Tools → Serial Monitor** at 115200 baud works.
- **WSL2:** the [`scripts/hardware-test/proffie-serial.sh`](../scripts/hardware-test/proffie-serial.sh) helper works under WSL2 once you've enabled USB device passthrough via [`usbipd-win`](https://github.com/dorssel/usbipd-win) — see Microsoft's [Connect USB devices](https://learn.microsoft.com/en-us/windows/wsl/connect-usb) guide. Otherwise stick to native PuTTY.

### What to capture

1. **Open the serial terminal first** (so it's already listening when the chip starts).
2. **Reset the board** — either by tapping the **RESET** (SW2) on-board button, by power-cycling (unplug USB + remove battery + replug), or by issuing `reboot` over the same serial terminal if the saber is alive enough to accept the command. The point is to force a fresh boot with your terminal already attached.
3. **Capture at least the first ~5 seconds of output.** ProffieOS's init runs through prop registration, board configuration, blade configuration, font scan, and battery telemetry in that span; whichever step the crash happens at will be visible.
4. **If the chip falls back to DFU mid-boot** (you see the saber's LED stay dark and `dfu-util -l` shows `0483:df11`), capture whatever output appeared before the fallback. Even one or two lines is useful.

### How to detach screen cleanly

On macOS / Linux, exit `screen` with **Ctrl-A** then **K**, confirm with **y**. Leaving an old `screen` session attached to the device will block future serial connections (the next `screen` invocation will silently hang). If you forget and get stuck, run `screen -ls` to list orphaned sessions and `screen -X -S <session-id> quit` to kill them.

### What to paste in your GitHub issue

File at [github.com/kenkoller/KyberStation/issues/new](https://github.com/kenkoller/KyberStation/issues/new) (use the **Hardware report** template if it offers one) and include:

1. **Full boot log** — paste between triple-backticks so the formatting is preserved. Include the entire output from your `screen` session: the lines before the crash, the crash itself (often a stack-trace-like dump), and any output after. Don't trim — the full sequence is what identifies the failure mode.
2. **Vendor and chassis** — e.g. "89sabers V3.9-BT (Feasycom BT module)", "stock Proffieboard V3.9 from Hubbe", "DIY build, custom pinout (described below)". Match the rows in [`HARDWARE_COMPATIBILITY.md`](HARDWARE_COMPATIBILITY.md) if your chassis is listed.
3. **KyberStation version** — run `git describe --tags` in your KyberStation checkout, or note the version shown in the editor's About panel. If you used the live `kyberstation.app` instead of a local clone, note the date you exported the config.
4. **Path used** — pick one:
   - **Compile + flash (default)** — used KyberStation's default `config.h`, compiled with `arduino-cli`, flashed via `dfu-util`. Note: this path is known to fail on vendor chassis without a vendor profile — see [`HARDWARE_COMPATIBILITY.md`](HARDWARE_COMPATIBILITY.md).
   - **Vendor profile + compile + flash** — picked a chassis profile in the editor before exporting. Note which profile (`89sabers-v3.9`, `sabertrio-standard`, etc.).
   - **Custom-paste + compile + flash** — pasted your factory `config.h` into the **CUSTOM · Paste your config.h** chassis option. Attach the sanitized version of the pasted config.
   - **Runtime presets (SD card)** — wrote `presets.ini` to the SD card instead of flashing firmware. Include the saber's `pli` output if you can capture it.
5. **Expected vs actual behavior** — one or two sentences. Example: "Expected: saber boots, font announces. Actual: USB doesn't re-enumerate after `:leave` completes; chip falls back to DFU within ~2 seconds."
6. **Recovery status** — confirm you've successfully reflashed your backup from [§7](#7--mandatory-back-up-your-existing-firmware) (or note that you skipped the backup and now need help). Recovery first, debugging second — the saber being functional makes everything easier.

### Then recover

Once the log is captured: detach `screen`, enter DFU mode again, and follow [§12 Recovery](#12-recovery--restoring-from-backup) to flash your backup. The captured log is what you needed; the saber should be back to its original firmware in ~30 seconds.

---

## 10. The WebUSB FlashPanel is experimental

KyberStation's in-browser FlashPanel (the FLASH button on the bottom Delivery rail) is shipped as **experimental** in v1.0. The protocol is implemented and verified against a comprehensive mock test suite, but on real hardware the manifest phase has a known bug that can leave the chip stuck in DFU mode after a successful write.

**For v1.0, use the `dfu-util` workflow above.** It's the validated path; it has the mandatory backup step; it's recoverable.

The FlashPanel will be revisited in v0.16+ once we've root-caused the manifest-phase issue. If you want to experiment with it anyway: the panel itself has a disclaimer + acknowledgement step, and you can always recover via this guide.

---

## 11. Vendor-customized boards

Some saber vendors customize the Proffieboard before shipping — different bootloader, different Option Bytes, different memory layout. **A stock ProffieOS firmware compiled with default settings may not boot on a vendor-customized board.**

### 89sabers V3.9-BT — custom flashing works (2026-12-23)

A KyberStation `config.h` built from the vendor profile was compiled, flashed and tried in the hilt; all 11 test presets worked. One board was tested.

Eleven earlier builds failed (2026-05-14 → 05-19) because of our own recipe: we wrote a `.iap` image, which has no boot block, to `0x08000000`. Such an image can't start on *any* Proffieboard. Earlier versions of this guide blamed a vendor lock or a "boot from Bank 2" setting; both were wrong. The old investigation is kept in [`PROFFIE_V39BT_FLASH_FEASIBILITY.md`](research/PROFFIE_V39BT_FLASH_FEASIBILITY.md).

- **ProffieOS Runtime Presets are still the easier path**, and they keep the factory firmware. Flash only if you want what they can't carry, such as the motion styles.
- **Take a full 512 KiB backup first**, both banks. `scripts/hardware-test/safe-flash.sh` refuses to run without one.
- **Your factory presets won't show** while custom firmware is on the board, and app control over Bluetooth is untested.
- **On a Mac**, a pop-up may ask to allow the accessory after the flash. The board has no serial port until you answer it.

### 89sabers V3.9 (non-BT)

89sabers publishes a 4-config layout (`89V3_OBI.h`, `89V3_Purple.h`, `89V3_green.h`, `89V3_allfont.h`); the four are functionally identical, differing only in the first preset's blade color. The board needs a two-blade config (128-LED main blade + 30-LED crystal chamber), so pick the 89sabers V3.9 chassis in KyberStation before exporting.

**Do not write to alt=1 (Option Bytes)** unless you have an ST-Link and STM32CubeProgrammer ready as a recovery path. Flashing ProffieOS never needs it. Our original V3.9 board stopped running firmware after an Option Byte experiment on 2026-04-29. It was not damaged: the images written to it afterwards had no boot block, and it passed a full test on 2026-12-23.

#### Known Option Byte fingerprints (89sabers V3.9 family)

For sanity-checking a fresh backup against known states. SHA256 of the 64-byte Option Bytes dump from `dfu-util -a 1 -U option-bytes-pre.bin -s 0x1FFF7800:64` (the explicit `-s` is required — without it, dfu-util pads the read to 16 KB and the SHA is meaningless):

| SHA256 prefix | State | Origin |
|---|---|---|
| `5e98c71ace8fafc1…` | **89sabers V3.9 pristine, variant A.** | 89sabers V3.9 board #1, 2026-04-30 pre-incident |
| `4c2b2194ca8148d1…` | **89sabers V3.9-BT pristine** AND **89sabers V3.9 board #1 post-recovery-attempt**. Differs from variant A by a single bit at OPTR byte 2 bit 4. Bank 1 contains a valid ARM Cortex-M vector table and a full firmware image (~99% flash populated); chip boots normally. | 89sabers V3.9-BT board, 2026-05-14 pristine; 89sabers V3.9 board #1 after 2026-04-29 OB writes |

**Key takeaway:** the fingerprint table is informational, not authoritative for brick detection. A non-matching fingerprint is **not** itself a brick signal. The actual brick signal is "chip will not boot when DFU is exited and the BOOT0 pin is released" — a runtime test, not a hash comparison. Always pair an OB hash check with a boot-test (let the saber try to boot normally; if it does, the OB state is functional regardless of fingerprint).

The helper script `scripts/hardware-test/backup-proffieboard-v3.sh` runs this comparison automatically; it exits non-zero only if the dump hits the "bricked board #1 mid-recovery" fingerprint AND the chip's vector table looks invalid. For V3.9-BT the standard pristine fingerprint is `4c2b2194…`.

### KR Sabers, Saberbay, Vader's Vault

These vendors use similar customization patterns to 89sabers — vendor splash screens, custom font selections in the default config, and sometimes their own prop files. **Don't touch Option Bytes**, start from the vendor's own config, and keep your backup.

### Stock Proffieboards (Fredrik Hubbe / direct from the vendor)

If you bought your Proffieboard directly from [fredrik.hubbe.net](https://fredrik.hubbe.net/lightsaber/v3/) or assembled it yourself, you have a stock board. No Option Byte gotchas, no vendor bootloader stage. The standard workflow Just Works.

---

## 12. Recovery — restoring from backup

If your new firmware doesn't boot, you can always restore the backup you took in [§7](#7--mandatory-back-up-your-existing-firmware):

```bash
# 1. Re-enter DFU mode (same button combo as §6).
# 2. Verify the chip is visible:
dfu-util -l

# 3. Write the backup to the start of flash:
dfu-util -d 0x0483:0xdf11 -a 0 -s 0x08000000:leave \
  -D ~/my-saber-backup-YYYYMMDD.bin
```

This restores your saber to exactly the state it was in before you started. Original sounds, original config, original everything. **30 seconds, fully recoverable.**

If the backup file restore also fails to boot:

- Double-check the file size matches the board's flash (524288 bytes for V3, 262144 bytes for V2).
- Try a stock ProffieOS binary from the [Crucible forum](https://crucible.hubbe.net/) as a fallback "is the chip alive?" check. If a stock binary boots, your backup file is corrupted; if a stock binary also doesn't boot, you have a different problem (see [§13](#13-troubleshooting)).
- File a GitHub Issue with the output of `dfu-util -l`, a description of what you flashed, and the boot log captured per [§9](#9-if-the-flash-fails--capture-boot-logs).

---

## 13. Troubleshooting

### Saber doesn't boot after flashing — diagnosing it

This is the first thing to check whenever a fresh flash produces a non-booting saber. Capture the boot log over USB serial per [§9 If the flash fails — capture boot logs](#9-if-the-flash-fails--capture-boot-logs) before reflashing your backup — the log usually identifies the exact failure step (wrong `NUM_BLADES`, missing prop define, BT-variant chassis mismatch, etc.) and turns "my flash failed" into an actionable bug report. Then recover via [§12](#12-recovery--restoring-from-backup).

### `dfu-util: No DFU capable USB device available`

The chip isn't in DFU mode. Re-do the button combo from [§6](#6-enter-dfu-mode). On Linux, also confirm the udev rule is in place — without it, the device is owned by `root` and `dfu-util` returns this error.

### `dfu-util: Cannot open DFU device 0483:df11`

Permission issue. Linux: install the udev rule. macOS: usually transient; unplug/replug and retry. Windows: re-run Zadig and confirm WinUSB driver is bound to STM32 BOOTLOADER.

### `dfu-util: Invalid DFU suffix signature`

Expected — `dfu-util` warns about this but proceeds. Make sure you stripped the suffix per [§8](#8-flash); if you didn't, dfu-util will reject the file outright with a different error.

### Compile fails with "ProffieOS.ino:1:1: error: ..."

Your config references something the current ProffieOS source doesn't have, or your fqbn is wrong for the board variant. Confirm:
- `~/ProffieOS` is on a recent stable tag (`git -C ~/ProffieOS describe --tags`).
- Your fqbn matches your board (V3 vs V2).
- The downloaded `config.h` from KyberStation is the **full** config, not a single-preset style snippet (see [§4](#4-generate-your-config-from-kyberstation) limitation note).

### Sound cuts out or stutters

Try another SD card first. ProffieOS streams several sounds from the card at once, and a slow card can't always keep up. On our 89sabers V3.9, one card dropped sound in 3 of 24 light-ups. A different card had no dropouts in 24, on the same board with the same firmware. A bigger audio buffer and a slower card mode did not fix the bad card.

A 32 GB card marked A1 from a known brand is a sensible choice. The card that worked for us is 16 GB, FAT32, with 32 KB clusters. The slow one had 8 KB clusters; we haven't tested whether reformatting alone would help.

### Saber boots but no audio / no SD card

That's a hardware/SD issue, not a flash issue. Confirm the SD card is seated and FAT32 formatted, your `~/SaberFonts/` directory layout matches the ProffieOS expected structure, and the font you reference in the config exists on the SD.

### Saber boots, blade lights, but the wrong font plays

Your config references a font directory that doesn't match the SD layout. Compare the font name in your KyberStation config to the actual folder names on the SD.

### Saber boots, blade lights, but stays frozen / dim / doesn't shimmer

You probably flashed before loading sound fonts onto the SD card. The default `stable`, `unstable`, and `pulse` styles emit an `AudioFlicker<>` wrapper that gates blade modulation on the current audio level. With no SD card or with an empty SD card, ProffieOS sees `audio_level = 0` and locks the wrapper to the base color — modulation can't show through.

**Fix:** load your sound fonts onto the SD card first (see [README](../README.md) or your saber's font installation guide), then re-power the saber. The blade will modulate normally as soon as audio events fire. This is normal ProffieOS behavior on every Proffie-family board, not a KyberStation bug. See `docs/research/CODEGEN_CORRECTNESS_AUDIT_2026-05-15.md` Finding 2 for the technical detail.

### Chip stuck in DFU after manifest phase (`dfu-util: can't detach`)

Seen on 89sabers V3.9 boards. The chip is alive but won't run the new firmware. First check that you flashed the `.dfu` file, not the `.iap` ([§8](#8-flash)). Otherwise restore from backup ([§12](#12-recovery--restoring-from-backup)) — if you cleared Option Bytes, you may need ST-Link for full recovery.

---

## 14. FAQ

### "Can I just use Arduino IDE instead of arduino-cli?"

Yes. Open `~/ProffieOS/ProffieOS.ino` in Arduino IDE, select **Tools → Board → Proffieboard V3** (or V2), and use **Sketch → Export Compiled Binary**. That gives you the same `ProffieOS.ino.dfu` and `.iap` pair as `arduino-cli`; use the `.dfu` with the [§8](#8-flash) steps. With a stock board you can also press **Upload** in the IDE and skip `dfu-util` entirely.

### "Why not let KyberStation flash directly from the browser?"

We do — there's a WebUSB FlashPanel inside the editor. But on real hardware its manifest phase has a known bug, so for v1.0 it's labeled experimental and we recommend the dfu-util workflow as the validated path. See [§10](#10-the-webusb-flashpanel-is-experimental).

### "Do I really have to back up every time?"

Strictly: only the first time, since the backup captures whatever firmware your board shipped with. After that, you have the file and can re-flash it any time. But — backing up before each flash takes ~30 seconds and means you can always roll back to the *exact* working state you were in. Cheap insurance.

### "What's the worst that can happen if I skip the backup and the flash goes wrong?"

The chip is alive (the STM32 ROM bootloader is silicon-burned and recoverable via DFU). But you'd have lost any vendor customization that came with the board — vendor splash screens, vendor-default presets, vendor-tweaked option bytes. Restoring those without a backup means contacting your saber vendor and asking for their factory firmware, which they may or may not provide. With a backup: 30 seconds and you're done.

### "Can I share configs with other people?"

Yes — KyberStation has a Kyber Code share feature that encodes the full config into a URL. Click the share button in the editor header. The recipient opens the URL in KyberStation, sees your design, and can export their own config.h to flash.

### "What about Verso, CFX, Golden Harvest, Xenopixel?"

KyberStation's editor and visualizer work for any Neopixel saber, but the **flashing path is Proffieboard-specific**. CFX and Golden Harvest use their own proprietary tools; Xenopixel boards are flashed via SD card config files, not USB DFU. KyberStation's role on those boards is design and visualization, not flashing.

---

## See also

- [`docs/HARDWARE_COMPATIBILITY.md`](HARDWARE_COMPATIBILITY.md) — public compatibility matrix: which vendor chassis have been tested, by which path, and what's known to work or not. Check before flashing a vendor chassis for the first time.
- [`docs/WEBUSB_FLASH.md`](WEBUSB_FLASH.md) — protocol details for the (experimental) in-browser flasher.
- [`docs/PROFFIE_REFERENCE.md`](PROFFIE_REFERENCE.md) — ProffieOS template reference, useful when debugging config errors.
- [Fredrik Hubbe's Proffieboard docs](https://fredrik.hubbe.net/lightsaber/v3/) — upstream hardware documentation.
- [Crucible forum](https://crucible.hubbe.net/) — the saber community's canonical Q&A archive.

---

**Found a bug in this guide, or a vendor combo we haven't documented?** [File an issue](https://github.com/kenkoller/KyberStation/issues/new?template=bug_report.md) with the saber vendor + board variant + your OS + what happened. KyberStation is a hobby project and your hardware report makes the next user's experience better.
