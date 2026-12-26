# Release 0.25: Ken's notes from trying 0.24.0

Written 2026-12-24. Every note Ken sent, numbered, with what we found and what gets done.

**Status (2026-12-24): all 36 are built, and version 0.25.0 is prepared. It goes live when its pull request is merged.** Seen working in the app; the exports compile with the ARM toolchain and were compared with ProffieOS's own code. Still to do on a saber: a staff or crossguard, part of a blade, the crystal's own look, the new ignitions and retractions, a sound of your choice from the card, and installing from the browser (22).

Done differently than planned:
- 11: the triple and inquisitor shapes are gone. They were only a picture.
- 14: the crystal isn't in the full-screen view yet (backlog).
- 27: each effect can also take another sound of the font, or a file, and the SD card gets it.
- 33: the board is part of a saved saber too.

**A second round of notes (2026-12-24) is built too**, on the same branch:

| Note | What was done |
|---|---|
| The usual hilt needs more detail | New usual hilt, Meridian |
| 3D: a line between hilt and blade, a blur, and swinging when the mouse only passes | All three gone; only a drag swings |
| 3D versions of all hilt parts, and more of them | Every part has one; 85 parts became 121, 29 hilts became 40 |
| "On camera" as the first look | Done |
| Duality without the white band | The whole blade shifts with the tilt, preview and export |
| "As on saber" looks like a pause | It wasn't one. It is a setting now; Pause sits next to Ignite in both editors |
| One button to try everything | Play all |
| Customize each blade of a staff or crossguard | Each blade can have its own look; eight new designs |
| Covers on flat sword blades | Four outlines and six covers from what is sold and built ([sources](research/BLADES_ON_THE_MARKET.md)) |
| Hardware and setup don't use the width | Three columns, then the side blades and the look across the page |
| Quick controls don't convince | A row under the blade, and a Fine tuning page |

**A third round (2026-12-24) is built too:**

| Note | What we found | What was done |
|---|---|---|
| Blades look too skinny outside the editor | They were true to size, which is a hair's width in a small picture | Small blades are drawn half as wide again |
| Surprise Me is missing | It was only in Advanced | In Simple, the gallery and Advanced, with options |
| Reset and undo levels | Undo existed, with no list | History with 100 named steps, and Reset |
| Do the graphics settings do anything? | Little in 2D: high 38 %, low 22 % of one processor core | Fewer dots, coarser glow, fewer pictures a second: 31 % and 14 % |
| Where is the plastic tube? | Only on the Hardware page | Under View in both editors |
| Are colors and diffusion like a real blade? | No: LED numbers were shown as if they were screen numbers ([sources](research/COLOR_ON_THE_BLADE.md)) | The preview converts; exports are unchanged |
| New settings icon | | Done |
| Better list of presets for the saber | Two lists that didn't agree | One list, open from everywhere |
| Explain styles, ignitions and retractions on hover | | Done |
| Other improvements | The QR code was fake; about 80 color classes drew nothing or bright lines; phone rows were cut off; share pictures were hidden | All fixed, see the changelog |

Open for Ken: the built-in presets keep their numbers, so they look paler on screen now, as they always did on the saber. Compare the two, then decide whether to deepen the presets.

New on the list to try on a saber: a staff and a crossguard with a different look on each blade, and the new Duality.

On the saber since 2026-12-25: a short deck of 15 showpieces (`backups/gray-show-2026-12-25`). A longer test deck for the gray saber (`backups/gray-0.25-2026-12-24`, 46 presets) covers the new Duality, the 26 ignitions and retractions, part of a blade, the crystal's own look, and what 0.24 left untried. It can't test a staff or crossguard, a sound from the card or the browser installer.

**Rules for this release**
- Same as always: what the preview shows must be what the exported code does. A picture-only choice (hilt, tip, tube) says so.
- No fixed preset count in text people read. Say what is in the library, not how many.
- Facts about products or boards need a source. Research notes: `docs/research/BLADES_ON_THE_MARKET.md`, `docs/research/DFU_MODE.md`.

| # | Note | What we found | What gets done | Lane |
|---|---|---|---|---|
| 1 | Enter your own battery's specs | A "custom" battery exists, hidden at the bottom of Hardware, and is one setting for all sabers | Battery as part of the saber: capacity, max amps, how many cells; used by every estimate | Saber |
| 2 | Blade too fat next to the hilt | True: 32 units wide against a 20-unit hilt | Blade and hilt drawn on one scale, in inches | Blade |
| 3 | Tip isn't parabolic; let people choose tip or exact blade | True: always a half circle | Tip shapes, drawn everywhere a blade is drawn | Blade, Saber |
| 4 | What is the "Command ⌘K" button? | A search that jumps to any page, effect or theme | Call it what it does | Simple + help |
| 5 | Sliders for ignition and retraction time in Quick controls | Number boxes only | Sliders, keeping the exact number | Simple + help |
| 6 | Blades that are on the market, with their lengths | Only six lengths | A list of real blades with their LED counts | Saber |
| 7 | Is "Going out" different from a retraction? | No, it is the retraction, caught halfway | Name both states Ignition and Retraction | Blade |
| 8 | All states: can't size the window to see them all | True: the panel stops at 520 px and the blade takes half | All states always fit the panel | Blade |
| 9 | Designs must use the full length of the chosen blade | Styles are written in shares of the blade, but nothing checks it | A test over all presets at every length | Saber |
| 10 | "Stubby" blade on a full-length blade | Missing | A design setting for how much of the blade is used, exported | Saber |
| 11 | Dual blades, sword blades, crossguards | Preview only: config.h ignores the shape | Real exports for staff and crossguard; sword blades | Saber |
| 12 | Show the plastic tube when the blade is off | Missing | A setting, off at first | Blade |
| 13 | Better hilts and a hilt builder | A parts library exists, only whole hilts can be picked | Builder: parts, finishes, colors | Hilt |
| 14 | Crystal chambers that light up | Exported as a copy of the blade when the chassis has one | Own look for the crystal, drawn in the hilt and exported | Hilt, Saber |
| 15 | Home page: cards higher up | They start at the bottom edge of the first screen | Cards visible without scrolling | Site |
| 16 | Better blade preview | | New proportions, tip, glow falloff, tube | Blade |
| 17 | Can the app's colors be changed? | Yes, 30 themes, but only in Settings | Easier to find, also in Simple | Simple + help |
| 18 | DFU mode: say when it's needed, make it foolproof, show the buttons | Text only | Step-by-step guide with a drawing of the board and what can go wrong | Flash |
| 19 | The Effect looks icon isn't blue | An emoji the browser colors itself | Same drawn icons for all | Site |
| 20 | Glow above "Try it now" is cut off | A box around it clips the glow | Fixed there and wherever else a box clips a blade | Blade |
| 21 | Help mode: explain nearly everything | "?" buttons on some controls | A Help switch: point at anything to see what it does | Simple + help |
| 22 | Is "web flashing has a known problem" still true? Check all claims | No: it worked on a saber on 2026-04-20, and the "problem" was a wrong file | Wording corrected everywhere; backup first; last step made the same as dfu-util's; one bench test still to do | Flash, Site |
| 23 | Features page: glow doesn't follow the blade, black box behind it | | Glow follows the light; no box | Blade |
| 24 | Gallery: filters and more blades at once, no "See all" step | Shelves first, filters only after a click | One page with filters from the start | Site |
| 25 | No fixed preset number | Several places | Removed | Site |
| 26 | Try all effects from a gallery card | Missing | Ignite, retract, clash, blast, lockup and more in the card | Site |
| 27 | No placeholder sounds; only the user's own | Made-up tones play without a font | Removed; own fonts, played with the effects they belong to | Simple + help |
| 28 | Simple: browse the gallery without leaving | Missing | A gallery drawer in "Pick a look" | Simple + help |
| 29 | Simple: choose the retraction | Missing | A list next to the ignitions | Simple + help |
| 30 | More ignitions and retractions | 32 and 23 | More, built in ProffieOS's own terms | Ignitions |
| 31 | Easy to save and share designs? | Save and links exist | Checked from a new user's side, gaps fixed | Simple + help |
| 32 | Tell people whether a design fits their blade | Only on the Export page | A plain "fits your saber" line where designs are picked and edited | Saber |
| 33 | Save hilts, and the real hilt, blade and battery | Kept once per browser | Part of each saved saber | Hilt, Saber |
| 34 | Bug: "Fett263 Edit Mode" makes a click move the lockup | Found in the last review | Fixed | Blade |
| 35 | Bug: a look opened from the gallery is lost on a full page load | Found in the last review | Fixed | Site |
| 36 | Bug: Image Scroll reads the ignition time from unset memory | Found in the last review | Fixed | Ignitions |
