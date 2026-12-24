# Proffieboard bootloader ("DFU mode"): sourced facts

Researched 2026-12-24. Everything is paraphrased. Each line carries a tag for how strong it is:

- **[M]** the maker's own documentation or website (pod.hubbe.net, fredrik.hubbe.net)
- **[MP]** a post by the maker on the maker's forum (crucible.hubbe.net)
- **[ST]** the chip maker's document (AN2606 Rev 71, November 2026)
- **[C]** read in source code (ProffieOS 7.12 local copy, Proffieboard Arduino plugin 4.6)
- **[U]** a post by another forum user; helpful, not authoritative
- **[S]** a shop page
- **[P]** I looked at or measured the picture myself
- **[UNCLEAR]** no good source, do not state as fact

## The short version

1. All Proffieboards have two tiny push buttons on the board, BOOT and RESET, on the **same side as the USB connector**, at the **end away from USB**, next to each other across the width.
2. **They are not labelled on the board.** With USB pointing up (away from you) and the buttons facing you: **RESET is left, BOOT is right**. Same on V1.5, V2.2, V3.7 and V3.9.
3. Sequence: plug in USB, hold BOOT, press and release RESET, release BOOT. RESET must come up while BOOT is still down.
4. Most people never need the buttons. Arduino's Upload does the switch by itself; so does the serial command `RebootDFU`.
5. It worked when the computer lists a device named "STM32 BOOTLOADER". The saber is silent. On V3 the small green board light goes almost out.
6. To leave: press RESET alone, or remove **all** power (battery or kill switch, **and** USB).
7. A failed or interrupted write does not kill the board. The bootloader is stored in the chip by its manufacturer and uploads do not overwrite it.

## 1. Where the buttons are

### Facts for all versions

| Fact | Source |
|---|---|
| BOOT is part SW1, RESET is part SW2 | [M] https://fredrik.hubbe.net/lightsaber/v6/partmap.html and https://fredrik.hubbe.net/lightsaber/v5/partmap.html |
| Official pinout drawings have arrows naming BOOT and RESET. V3: https://fredrik.hubbe.net/lightsaber/v6/pinout.svg · V2.2: https://fredrik.hubbe.net/lightsaber/v5/pinout.svg · V1.5: https://fredrik.hubbe.net/lightsaber/v4/pinout.svg | [M], viewed [P] |
| In all three (USB pointing **down**) BOOT is left, RESET right | [P] |
| With USB pointing **away** from you, BOOT is right, RESET left | [U] https://crucible.hubbe.net/t/need-assistance-with-identifying-problem-with-my-saber/7613 (post 5); agrees with the drawings |
| No "BOOT" or "RESET" text beside the buttons on V2.2, V3.7, V3.9 | [P] pictures listed below |
| People really do miss them: one V3.9 owner saw no buttons at all | [U] https://crucible.hubbe.net/t/proffieboard-v3-9-solid-green-light/6118 |

**Orientation table (buttons facing you). Use this in the guide, because people hold the board every way:**

| USB points | BOOT | RESET |
|---|---|---|
| up / away from you | right | left |
| down / toward you | left | right |
| left | top | bottom |
| right | bottom | top |

Landmark that works in every orientation: **BOOT is on the side with the BATT+, 5V and GND pads; RESET is on the side with the two speaker pads.** True on V2.2 and V3.x [P, both pinouts].

### Size

- Board 33.2 x 17.8 x 4 mm, plus 3.2 mm for the micro USB port and SD slot. [S] stated for both versions: https://www.electronics123.com/shop/proffieboard-v2-2-open-source-sound-board-12057 and https://www.electronics123.com/shop/proffieboard-v39-open-source-lightsaber-sound-board-12096
- V3.9 is the same size as V2. [S] https://thesaberarmory.com/products/proffieboard-v3-9-open-source-sound-board (opens in a browser; refuses scripts)
- My measurement from the pad spacing (2.54 mm) gives the same 33.2 x 17.8 mm. [P]
- Artekit lists 50 x 15 x 10 mm for V3.9. That contradicts the above and the pictures; ignore it (possibly the package).

### Coordinates for the drawing, V3.9, button side

Origin is the top left corner of the board, **USB on the left**. x runs along the 33.2 mm length, y down the 17.8 mm width. Computed from the click areas in the maker's V3.9 part map (https://fredrik.hubbe.net/lightsaber/v6/partmap.html), scaled to 33.2 x 17.8 mm. Expect about 0.2 mm of error. [P]

| Part | x (mm) | y (mm) | Notes |
|---|---|---|---|
| Board outline | 0 to 33.2 | 0 to 17.8 | corners slightly rounded |
| USB connector (micro USB) | about -2 to 4.1 | 4.6 to 13.2 | centred on the short end; sticks out about 2 mm in photos (3 mm in the 3D render) |
| Main chip, square | 8.9 to 14.1 | 4.5 to 9.6 | |
| Charger chip | 4.9 to 8.3 | 11.7 to 14.9 | |
| Status light | 9.7 to 10.7 | 14.0 to 14.6 | V3 only |
| Motion chip | 17.8 to 20.9 | 10.7 to 13.3 | |
| **BOOT** | 24.1 to 26.5 | 3.8 to 7.3 | centre 25.3, 5.6 |
| **RESET** | 24.1 to 26.5 | 10.5 to 14.0 | centre 25.3, 12.2 |
| Bare metal strip (BATT-) beside BOOT | 26.5 to 27.1 | 1.9 to 5.0 | touches the button's edge |
| Bare metal strip (BATT-) beside RESET | 26.5 to 27.1 | 12.7 to 15.7 | |
| Three black power chips | 27.7 to 33.2 | 2.5 to 5.7, 7.3 to 10.4, 12.2 to 15.4 | at the end away from USB |
| Pads along each long edge | 13 per edge, first at 1.27, then every 2.54 | 1.25 and 16.5 | square, gold, with a hole |
| Pads on the short end away from USB | about 31.8 | two above and two below the middle chip | LED2 to LED5 |

So each button is a rectangle of about 2.4 x 3.5 mm including its solder tabs, standing across the board, with a round plunger of about 1 mm. The two centres are 6.7 mm apart, one on each side of the middle line. They sit about three quarters of the way from the USB end.

**Order from the USB end to the other end:** USB, main chip, motion chip, the two buttons side by side, three black power chips, LED pads.

**Pad names, V3.9, USB on the left**
- Top edge, left to right: BT3, Free2, Free3, Data1, Data4, RX, TX, 5V, BATT+, GND, BATT-, LED1, BT2
- Bottom edge, left to right: SD power (printed "sdvdd"), 3.3V, GND, Data3, Free1, Data2, SCL, SDA, SPKR-, SPKR+, BATT-, LED6, BT1

### Other side of the board

- The SD card slot is on the **opposite side** from the buttons, at the **USB end**, about 12 mm long and nearly the full width between the pad rows. V2.2 and V3.9. [P]
- V3.9 also has a round pad printed "Reset" on that side. It is a solder pad, not a button. [P] https://fredrik.hubbe.net/lightsaber/v6/bottom.webp
- Which way the card slides in: **[UNCLEAR]**, not settled from the pictures.

### V2.2

- Same outline, and BOOT and RESET sit in the same places within the measuring error (BOOT about x 24.0 to 26.4, y 3.8 to 7.2). [P] https://pod.hubbe.net/images/partmap.jpg (labels SW1 and SW2, shows both sides)
- Micro USB, centred on the short end.
- One **edge pad** is named RESET in the V2.2 pinout. Do not confuse it with the button.
- V2 has no status light. [MP] https://crucible.hubbe.net/t/well-i-think-i-killed-my-proffie/7899 (post 6)
- Visible differences: main chip is larger (about 7.5 mm); text "ProffieBoard V2.2". V3.9 says "PB V3.9".

### V3.9 (and V3.7)

As in the table. The product photo on the V3 page is a V3.7; its buttons are in the same place.

### V3.9-BT

- I found **no** maker or shop page for a Proffieboard with Bluetooth built in. Shops say Bluetooth needs a separate module. **[UNCLEAR]** as a board variant.
- KyberStation's own profile (`packages/hardware-profiles/src/profiles/89sabers-v3.9-bt.ts`) describes it as a V3.9 plus an external Feasycom FSC-BT909 module. On that basis the V3.9 drawing applies. This is an inference; a look at the real board would settle it.

### Other variants

- **V1.5:** same arrangement, larger white buttons. [M]
- **Sabers with a sealed core or chassis (Sabertrio and others):** the buttons may only be reachable through tiny holes, in one case behind the battery. [U] https://crucible.hubbe.net/t/sabertrio-proffie-core-reboot/6268
- **Sabers with a USB-C port on the hilt:** Proffieboards have micro USB, so a USB-C port is extra wiring, and it may only charge. [MP] https://crucible.hubbe.net/t/proffieboard-2-2-not-detected-on-arduino-and-pc/6885 (post 6), https://crucible.hubbe.net/t/board-doesnt-reset-boot-to-proffieos-properly-after-successful-upload/7090 (post 2)
- **Compatible boards from LGT, TXQ, KR and others:** layout **[UNCLEAR]**, no drawing found. Tell people to look for two tiny buttons side by side.

### Reference pictures

| Picture | URL |
|---|---|
| V3 pinout with BOOT and RESET arrows | https://fredrik.hubbe.net/lightsaber/v6/pinout.svg |
| V2.2 pinout with arrows | https://fredrik.hubbe.net/lightsaber/v5/pinout.svg |
| V1.5 pinout with arrows | https://fredrik.hubbe.net/lightsaber/v4/pinout.svg |
| V3.9 button side, clean render (best for tracing) | https://fredrik.hubbe.net/lightsaber/v6/top.webp |
| V3.9 SD side | https://fredrik.hubbe.net/lightsaber/v6/bottom.webp |
| V3.7 photo | https://fredrik.hubbe.net/lightsaber/v6/pb37.jpg |
| V2.2 photo, both sides | https://fredrik.hubbe.net/lightsaber/v5/pbv22.jpg |
| V2.2 part map, both sides | https://pod.hubbe.net/images/partmap.jpg |
| V3.9 photo with pad names (Artekit) | https://www.artekit.eu/resources/doc/proffieboard-v3.9/proffieboard-v3.9-pinout.jpg |

These belong to others. Draw our own; do not copy them into the site.

## 2. Getting in

### With the buttons

1. Plug the board into the computer. 2. Hold BOOT. 3. Press and release RESET. 4. Release BOOT. 5. Check for "STM32 BOOTLOADER"; if it isn't there, try again.
[M] https://pod.hubbe.net/howto/how-to-recover-from-a-bad-programming.html

- Why the order matters: the chip looks at BOOT when it starts, and releasing RESET is the start. [M] https://pod.hubbe.net/explainers/understanding-usb.html, [U] https://crucible.hubbe.net/t/unresponsive-proffie-after-failed-upload/2193
- **Variant without RESET:** with all power off, hold BOOT while connecting power, then release. [M] both part maps, under SW2
- If battery power is on, plugging in USB is not a start, so that variant needs the battery or kill switch off first. This follows from the maker's advice in [MP] https://crucible.hubbe.net/t/i-don-t-know-what-to-do/4916 (post 18).

### Without touching the board

- **Arduino Upload.** Arduino signals the selected port, the board restarts into the bootloader, the port disappears, and the upload tool waits for the bootloader. [M] understanding-usb page. In the code: opening the port at 1200 baud with DTR off starts a short countdown to the switch. [C] plugin, `stm32l4_usbd_cdc.c`; `use_1200bps_touch=true` in `boards.txt`
- **`RebootDFU`** typed in Arduino's Serial Monitor. The backup page calls this the easiest way. [M] https://pod.hubbe.net/howto/how-to-back-up-a-proffieboard.html, https://pod.hubbe.net/tools/serial-monitor-commands.html. Always compiled in for these boards, no define needed. [C] 7.12 `ProffieOS.ino` line 1140; still in the current upstream source.
- Both need a program that still runs and answers over USB. If it doesn't, only the buttons work.

### With the saber's own buttons

**No public source for any such way.** In 7.12 the only call that enters the bootloader is the serial command; no prop file contains one. [C] A search of the upstream repository finds the same single place.

**Conflict with our own docs, needs a test. [UNCLEAR]**
- `docs/FLASH_GUIDE.md` section 6 (lines 200 to 203) recommends, as the first method, holding POWER + AUX while plugging in USB (89sabers, Saberbay, KR Sabers) or AUX (Goth-3, Vader's Vault). It says only the 89sabers one was used by us and the rest is hearsay.
- One bench note records it working on the 89sabers V3.9-BT in May 2026: `docs/research/PROFFIE_V39BT_FLASH_FEASIBILITY.md` line 374. The program on the board was dead at that moment, so ProffieOS can't have done it. If the note is right, the likeliest reason is that this hilt has a button wired to BOOT or RESET. That is a guess.
- I found no shop, forum or maker page that describes it, and nothing in ProffieOS that would do it. For Saberbay, KR Sabers, Goth-3 and Vader's Vault there is no evidence at all.
- So don't offer it as a general method. At most name it for the 89sabers, after a test: battery off, hold POWER + AUX, plug in USB, look for STM32 BOOTLOADER. Then repeat **without** holding anything, to rule out that the board was already going there by itself.

## 3. When it is needed

| Task | Bootloader? | By hand? |
|---|---|---|
| Uploading a new config or ProffieOS to a working saber | yes | no, Arduino switches it [M] |
| Writing a compiled file with another tool (dfu-util, the maker's web page) | yes | `RebootDFU` or the buttons [M] backup page |
| Backing up the program on the board | yes | same [M] |
| Board that crashes, or an upload that was interrupted | yes | **buttons** [M] recovery page |
| No port in Arduino | yes | buttons, then Upload; the port returns afterward [M] https://pod.hubbe.net/troubleshooting/wheres-my-port.html |
| Installing the Windows driver with Zadig | yes | yes [M] https://pod.hubbe.net/tools/zadig.html |
| Copying fonts or editing files on the SD card | **no** | |
| Changing presets over serial or in the ProffieOS Workbench | **no**, and it can't work in the bootloader: ProffieOS isn't running | |

- The maker tells beginners who reach for the buttons first that it is generally not required. [MP] https://crucible.hubbe.net/t/recently-got-kylo-saber-from-zia-sabers/4567 (post 2)
- **A brand new, blank chip** starts in the bootloader by itself, because its memory is empty. [ST] Table 2, pattern 16. Whether shops ship boards blank or programmed: **[UNCLEAR]**.

## 4. How to tell it worked

**On the computer:** a device named "STM32 BOOTLOADER" (the real name has two spaces), USB id `0483:df11`. No serial port and no SD card drive are shown; that is normal.

| System | Where to look | Setup |
|---|---|---|
| macOS | Apple menu, About This Mac, System Report, USB [M] | none [M] |
| Windows 10/11 | Control Panel, Devices and Printers [M]; newer: Settings, Bluetooth & devices, among the other devices [MP] https://crucible.hubbe.net/t/led-status-light-proffieboard-v3-9/5987 (post 2) | run `proffie-dfu-setup.exe` once [M] |
| Linux | `lsusb`; shown as "STMicroelectronics STM Device in DFU Mode" (http://www.linux-usb.org/usb.ids) | copy the plugin's `*.rules` files to `/etc/udev/rules.d`, reboot [M] |

Sources: https://pod.hubbe.net/troubleshooting/usb-connection-issues.html and https://pod.hubbe.net/proffieboard-setup.html

**Windows driver**
- First choice is proffie-dfu-setup, from the setup page (it gives a SHA-256 to check). Zadig is the manual way. [M]
- The board need not be connected for proffie-dfu-setup; if it doesn't take, run it again with the board in the bootloader. [MP] https://crucible.hubbe.net/t/zadig-is-dead-long-live-libdwi/2799
- With Zadig: board in the bootloader, Options, List All Devices, choose STM32 BOOTLOADER, **check the id is 0483 df11 and stop if it isn't**, choose WinUSB, Replace Driver. Zadig has no undo. [M]
- "Proffieboard" and "STM32 BOOTLOADER" are two different devices to Windows, so changing one driver does nothing to the other. [M]

**On the saber**
- Silent. If it plays its start sound, it restarted normally: BOOT was let go too early. [U] https://crucible.hubbe.net/t/dfu-driver-issues/5824 (post 6)
- V3: the board light becomes extremely dim and looks off except in a dark room. [MP] thread 5987 post 2, repeated in 4420 and 5528
- V2: no board light, so nothing to see there.
- Blade and hilt lights: ProffieOS isn't running, so nothing responds to buttons or movement. **[UNCLEAR]** whether everything stays dark. The maker says a red pixel can sometimes be lit then ([MP] https://crucible.hubbe.net/t/red-light-on-pcb/4420, post 2). Do not promise "completely dark".

## 5. Getting out

- **After a successful upload** it restarts by itself, plays the boot sound, and the port returns. [M]
- **Without uploading:** press and release RESET alone, or remove all power. Battery (or kill switch) **and** USB; either one keeps it powered. [MP] https://crucible.hubbe.net/t/proffieboard-stuck-in-bootloader32-help/7874 (post 2). Nothing was written, so the old program starts.
- **If it comes back in the bootloader:** upload again first. If that doesn't help, suspect a stuck BOOT button. A badly damaged program can also cause it, which is rare. [MP] same post. Dirt or solder residue on the board caused it once. [U] https://crucible.hubbe.net/t/proffieboard-stuck-in-bootloader-mode/3205
- **Upload reached 100% but the saber doesn't respond:** happens now and then, to the maker too (roughly 1 in 20 by their guess). Press RESET or replug USB. [MP] thread 7090 post 2. In that thread one sealed-core saber needed its battery power cut. [U]

## 6. What goes wrong

| What the person sees | Likely cause | Fix | Source |
|---|---|---|---|
| Nothing appears on the computer | Charge-only or bad cable, the most common cause | Try several cables, another port, another computer | [M] usb-connection-issues; [MP] 4567 |
| Nothing appears, plugged into the hilt's own port | That port may only charge | Use the micro USB on the board | [MP] 6885 post 6 |
| Saber plays its start sound | RESET pressed without BOOT, or BOOT released first | Repeat; release BOOT last | [U] 5824; https://crucible.hubbe.net/t/proffieboard-not-recognized-by-computer/3777 |
| Buttons seem to do nothing | They are tiny with a faint click | Use a flat plastic tool; feel for the click | [U] 5824; [MP] 7899 |
| No port in Arduino while in the bootloader | Normal | Press Upload anyway | [M] recovery page |
| Counts 10 to 1, then fails | Bootloader never appeared: wrong port, or wrong driver on Windows | Choose the right port; or enter by hand | [M] understanding-usb, https://pod.hubbe.net/troubleshooting/is-it-uploading.html |
| "Cannot open DFU device 0483:df11" | Found, but the computer may not talk to it | Windows: proffie-dfu-setup. Linux: udev rules | [M] is-it-uploading |
| Windows driver keeps changing back | Known culprits: Cura and Guillemot racing wheel drivers | Remove them, install again | [MP] https://crucible.hubbe.net/t/cant-upload-config-file-into-proffieboard/1878 (post 7) |
| Starts, then stops at some percentage ("exit status 74") | Connection dropped, usually the cable | New cable, then another port or computer. Board is still fine | [MP] https://crucible.hubbe.net/t/upload-problems/5522; a new cable solved it for 4 boards |
| Unplugged during the write; saber is dead | Half a program | Buttons, then upload again | [M] recovery page; [MP] 4916 post 15 calls it harmless |
| Fonts missing or card unreadable afterward | SD card was mounted as a drive and not ejected first | **Eject the drive before uploading or switching** | [M] https://pod.hubbe.net/installing-proffieos.html; [MP] https://crucible.hubbe.net/t/battery-while-in-os-workbench/8111 (post 11) |
| Write says fine, saber stays dead | `.iap` written to the start of memory. It lacks the starting block | Buttons, then write the `.dfu` | [C] plugin `platform.txt` builds the .iap with the `.boot` part removed; Arduino itself uploads the `.dfu`. Confirmed on two boards in this project's notes |
| Compile stops: select Proffieboard V2 / V3 | Board menu and config disagree | Choose the right board | [C] `proffieboard_v2_config.h`, `proffieboard_v3_config.h` |
| Starts, but blade dark, buttons wrong or an error is spoken | Config doesn't match the wiring | Upload the right config, ideally the maker's file for that saber | [M] https://pod.hubbe.net/troubleshooting/what-is-it-saying.html |

**USB hub:** no source says to avoid hubs. The maker once suggested **adding** one as a test (thread 5522, post 14; it didn't help). Don't blame hubs in the guide. "Plug straight into the computer" is fine as a neutral step.

**A finished file for the other board version** (V2 file on a V3 or the reverse): the chips differ (L433 with 256 KB, L452 with 512 KB), so expect it not to run. What the person sees is **[UNCLEAR]**. By everything in the next section it is recoverable.

### Can a failed write ruin the board?

**No, according to the maker and the chip's documentation.**

- The maker: wrong software or drivers cannot fry or permanently brick a board; at worst it stops until you enter the bootloader and write again. [MP] https://crucible.hubbe.net/t/2732 (post 2)
- The bootloader is part of the processor and can't be changed. [M] understanding-usb
- It sits in the chip's system memory, programmed during chip production, separate from the program memory. [ST] AN2606 page 1 and tables 177 and 179. https://www.st.com/resource/en/application_note/cd00167594-stm32-microcontroller-system-memory-boot-mode-stmicroelectronics.pdf

**What can block the bootloader: the chip's protection settings ("option bytes")**

- **Read protection level 2** stops the chip from starting its bootloader. [ST] AN2606 section 4.1. ST describes that level as irreversible (AN5156). I read this only in a search excerpt, because ST's page didn't load.
- The BOOT button counts only while two settings have their usual values (nSWBOOT0 = 1, nBOOT1 = 1). [ST] Table 2, pattern 16. Other values could make the button do nothing.
- **A normal upload touches none of this.** The upload tool writes only to program memory: `-a 0 -s 0x08000000:leave`. [C] `stm32l4-upload`. The option bytes are a separate target (`alt=1` in dfu-util).
- So the danger is in hand-typed commands. The guide should say never to write to "Option Bytes", and should not teach dfu-util's `unprotect` or `mass-erase`, which erase the program.
- Whether any saber vendor ships boards with protection on: **[UNCLEAR]**.

**What really does kill boards: electricity and tools**

- If BOOT+RESET done properly never shows STM32 BOOTLOADER, whatever the cable, the maker considers the board broken. [MP] 6885 post 6, 7899 post 6
- A board that gets hot points to a short. Unplug it. [MP] 4420 post 4
- One narrow software risk on V3: some pads share two chip pins, and a config that drives both differently can overload the chip. [M] https://fredrik.hubbe.net/lightsaber/v6/ This sits awkwardly with the maker's "cannot fry" statement; see Doubts.

**Suggested wording:** "If something goes wrong here, your saber isn't broken. It just has no working program until you write one again."

## 7. Power and tools

**Battery**
- No official page says to take the battery out, or leave it in, for flashing.
- For USB use with the Workbench, the maker says a battery isn't required and it makes no difference if it is there. [MP] 8111 post 4
- For entering the bootloader, the maker says the kill switch may be on or off and the SD card in or out. [MP] 4916 post 18
- For failing uploads without a battery, the maker suggested trying with it. [MP] 5522
- One saber needed its battery in before USB worked; the maker says that can be normal, depending on wiring. [MP] 8111 post 6
- One user advises battery power **off** on LGT sabers, to avoid shorting the board. [U] 8111 post 2
- V3's reverse polarity protection does **not** work while charging, so putting a battery in backwards with USB connected is dangerous. [M] V3 page. Good rule: never insert or swap the battery while USB is plugged in.

**Tools**
- Never use metal; use a flat wooden or plastic tool. [U] 7613 post 5. Others suggest plastic tweezers, a card edge or a fingernail; the maker uses a flat 2x8 LEGO plate. [MP] 5824 post 7
- The reason is visible in the drawing: a bare BATT- strip touches the edge of each button, GND is beside BOOT, and BATT+ is about 5 to 6 mm away. [P]
- The part maps do mention a paperclip or tweezers, but only to bridge BOOT's pads on a board whose **button has come off**. That is a repair. Leave it out of a beginner's guide.
- Take the SD card out before **soldering**. [M] V3 page. Not needed for flashing.

## Doubts

1. **V3.9-BT layout** comes from the project's description (V3.9 plus a separate module), not from a picture of that board.
2. **Compatible boards** (LGT, TXQ, KR): no drawings found. The guide should not claim its drawing fits every saber sold as "Proffie".
3. **Coordinates** are measured from a 3D render. Good for a drawing, not for making a tool or case. How far USB sticks out differs between render (3 mm) and photos (2 mm).
4. **Vendor differences.** Button color varies (gold or silver), and the "ZZ" logo between the buttons is on some boards only. Don't use either as the only landmark.
5. **"Completely dark"** is not safe to promise (section 4).
6. **Battery in or out:** no official rule, and forum advice differs for LGT sabers. Safest wording: either is fine for a normal Proffieboard; follow the saber maker's advice if it differs; never handle the battery while USB is connected.
7. **"Cannot be damaged by software"** is the maker's statement, yet the V3 page warns about configs that drive shared pads. Say "a failed or interrupted write", not "nothing you upload can ever hurt it".
8. **Level 2 being irreversible** on these exact chips: the ST page and the chip's reference manual could not be read. That the level blocks the bootloader is confirmed in AN2606.
9. **Blank or programmed from the shop** and **which way the SD card slides in**: not found.
10. **Menu paths** for Windows and macOS come from the maker's pages and may have moved in newer versions. Check on a current machine before taking screenshots.
11. Forum posts were read as plain text. Attached pictures and videos were not viewed.

12. **POWER + AUX** from our own flash guide: no outside source, one bench note in favor, for the 89sabers V3.9-BT only (section 2).

The conflicts this research found in our own docs were fixed on 2026-12-24.
