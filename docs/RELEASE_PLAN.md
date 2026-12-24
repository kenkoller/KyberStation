# Release plan

**Written:** 2026-12-23 · **Status:** approved 2026-12-23. Steps 1–10 and 12 are done: v0.24.0 went live on 2026-12-24. 0.25 follows ([its plan](RELEASE_PLAN_0.25.md)), then step 11.

**How this was checked:** the live site and a local build were used as a first-time visitor, a casual user and an advanced user, on a desktop, a laptop, a tablet and a phone size, with automated checks for text size, contrast and speed. Blade ideas were compiled and run against ProffieOS 7.12's own code. No saber was touched.

---

## The short version

The parts that are hard to build are in good shape: the simulation, the code generator, the hardware checks. What holds the app back is everything around them. The blade is a thin strip in a wall of controls, a new visitor answers setup questions before seeing one, and the same preset looks different on each screen.

So the plan is: make it **simple first**, make **one good-looking blade** and use it everywhere, make presets **easy to find and keep**, then add new interactive blades and the guides.

---

## Already fixed on this branch

| Problem | How bad |
|---|---|
| The **3D** button crashed the whole editor for everyone, since v0.23.0 | Critical |
| Reloading the page threw away the design you were working on | High |
| Saved presets did not show in the gallery's default view | High |
| Links to a shared design stopped at a splash screen and five setup questions | High |
| "Launch Wizard" on the home page did nothing on phones and tablets | Medium |
| Addresses ending in `/` (such as `/editor/`) gave a 404 | Medium |
| The wizard called a stock Proffie V3 "verified"; the FAQ said the app works offline; the home page said flashing was "validated end-to-end" | High, for trust |
| Search engines were sent to `kyberstation.com`, which does not serve the app, and to page addresses missing `/KyberStation` | Medium |
| Shared links to the home page had no preview image | Low |
| Old counts and removed features in the README and in-app docs; splash screen said 0.3.0-alpha | Low |

---

## What is still wrong

### High

1. **The editor hides its best feature.** On a 1440×900 screen the blade is a strip about 110 pixels tall. The rest is panels, meters and status readouts, some of them meaningless without a saber connected (`CONN IDLE`, `STOR 1%`), plus a scrolling line of alien text. "Surprise Me" appears twice.
2. **First visit starts with questions.** A splash screen, then five setup steps, then a separate four-step wizard that asks for the saber again.
3. **A blade looks different on every screen.** See [Blade rendering](#blade-rendering).
4. **Phones and tablets are missing basics.** On a phone there is no Save, Share or Wizard button, and Undo exists only inside some panels. On a tablet the analysis toolbar sits over the blade, and there is no Save or Wizard.
5. **Text is too small.** In the editor, 266 of 268 pieces of text are under 12 px and 192 are 9 px. In the gallery, 991 of 992.
6. **455 presets in one long list.** It opens on Obi-Wan and goes on in order. Filters use shorthand (PT, OT, ST, EU). Nothing is featured, and the seven interactive styles are not pointed out.

### Medium

7. **Export talks to experts.** The dialog leads with `config.h` and mentions internal terms ("Encoding-contracts audit", "Phase C"). The Flash dialog opens with long warnings, and its bundled firmware files do not exist (404).
8. **At 1024×768 the header overlaps itself**; Save and Queue are drawn over other controls.
9. **The editor loads slowly on a modest connection:** 7.8 s to its main content with a slowed processor and network (home page 2.4 s, gallery 2.9 s), from about 1.1 MB of code.
10. **Saving uses a plain browser prompt**, always makes a new copy, and ignores the tags and notes the app can already store.
11. **Low contrast and small targets.** 12 low-contrast texts in the editor and 6 on the home page; 61 controls in the editor are smaller than 24 px.
12. **Three "Discussions" links are dead** (README, Settings, new-issue page) because Discussions is off for the repository.
13. **Next.js 14 is past end of life.**

### Low

14. The gallery's status bar shows editor readouts, including a preset name that isn't open.
15. The home page and gallery request a file that does not exist (`KyberStation.txt`), a harmless 404.
16. The installable-app claim is only partly true: it can be added to a home screen, but nothing works offline.
17. The 3D view starts so close that the hilt is out of frame.

---

## Simple and advanced

One editor with two levels, and a switch that is always visible. Nothing is removed; Advanced is today's editor, tidied.

**Simple** (the default for new visitors)

- The blade fills the screen, large and horizontal.
- Under it: **Pick a look · Color · Ignition · How it reacts · Put it on my saber**. Each opens one small panel.
- A row of actions to try: Ignite, Swing, Tilt, Twist, Clash, Blast, Lockup. Dragging the blade swings it.
- Save, Share and Undo are always visible, on every screen size.
- No splash screen and no questions. The saber is asked for once, at "Put it on my saber", where the answer matters.

**Advanced** (one click, remembered)

- The current sections: layers, routing, templates, gestures, audio, analysis, code.
- Status readouts appear only when there is something to report.

A design moves between the two levels without losing anything. If a design uses something Simple can't show, Simple says "This blade has advanced settings" with a button.

---

## Blade rendering

**Today there are about five drawings of the same blade:**

| Where | What it looks like | Runs the generated saber code? |
|---|---|---|
| Editor | Almost white core, colored halo | Yes |
| Gallery and home page | Flat color, visible LED stripes, blurry on sharp screens; unstable red blades get harsh white bars | No, an approximation |
| Saved GIFs and share cards | A different halo again | No |
| Fullscreen | Same as the editor | Yes |
| 3D | Soft glow, good, but opens too close | Same colors as the editor |

**Plan**

1. **One light model, shared by all of them.** The LED colors come from the generated ProffieOS code, then one set of rules turns them into a glowing tube: the core, the plastic, the halo and light on the surroundings.
2. **Two looks, one switch.** *To the eye*: rich, saturated color with a soft bright center, as a blade looks in a room. *On camera*: the white core of film and photos. I recommend *To the eye* as the default, since you asked for richer colors.
3. **Gallery thumbnails run the real code too**, drawn once and only animated on hover, so 455 cards stay fast.
4. **A bigger stage** with a darker background, a faint reflection, and a hilt you can see.
5. **Check against a real blade.** Photograph the blackboard's blade with a few known colors and tune the *To the eye* look to it. This needs the bench, so it can come later.

What stays true: the look may change how light glows, never which LEDs are lit, when, or in what color.

---

## Presets

**Browsing**

- Open with short shelves: **Yours**, **Interactive**, **Favorites from the films**, **Unusual**, **New**. "See all 455" opens the full list.
- Full words in the filters, tucked behind one button on phones.
- Each card plays its trick when you hover or tap: a tilt blade tilts, a clash blade gets hit.
- A label on each preset says how it can reach a saber: *SD card* or *needs firmware*.

**Saving**

- Save opens a small panel: name, optional notes and tags, a picture made for you.
- **Save** updates the preset you opened; **Save as new** makes a copy.
- A heart marks any library preset as a favorite.
- **Export all / Import** as one file, because browser storage can be cleared. The app reminds you once you have a few.

---

## New interactive blades

All 13 were written as real ProffieOS styles, and **all 13 compile** against ProffieOS 7.12. I then played swings, clashes, tilts and twists through ProffieOS's own code. "Works" below means it did what is described there. This was done on the Mac: they have not been built with the board's own toolchain, and none has been on a saber.

| Blade | What you do | What the blade does | ProffieOS functions | Result |
|---|---|---|---|---|
| **Duality** | Point it up, or down | Blue when raised, red when lowered; in between, the whole blade shifts from one to the other | `BladeAngle`, `ChangeSlowly`, `SmoothStep` | Works |
| **Hourglass** | Turn it over | Point it down and light pours in over a few seconds, like sand; point it up and it drains | `BladeAngle`, `IsLessThan`, `ChangeSlowly` | Works |
| **High Striker** | Hit something, gently or hard | Like the fairground bell: the harder the hit, the higher the light climbs, green to red | `ClashImpactF`, `HoldPeakF`, `SmoothStep` | Works at the one strength tried; soft and hard hits not compared |
| **Kinetic Battery** | Swing to charge, then clash | Each swing fills more of the blade; a clash lets it all go as a white wave | `IncrementWithReset`, `ThresholdPulseF`, `EffectPulseF`, `TrWaveX` | Works |
| **Battle Scars** | Clash again and again | Each hit leaves a glowing orange mark that cools over seven seconds; several can glow at once | `MultiTransitionEffectL`, `EffectPosition` | Works; not in our preview yet |
| **Meltdown** | Hold a lockup | The contact point glows, spreads, and after a few seconds goes white hot, then cools | `LockupTrL`, `TrExtend`, `BrownNoiseFlicker` | Works; our preview never goes white |
| **Calm** | Hold still | The blade settles into slow breathing; moving breaks the calm and it crackles | `SwingSpeed`, `ChangeSlowly`, `Sin` | Works |
| **Tuning Fork** | Twist your wrist | Bands of light widen, narrow and slow down, like tuning a radio | `TwistAngle`, `StripesX` | Works |
| **Two Spells** | Hold Aux and twist right or left | Right freezes the blade for three seconds, left sets it on fire | `EFFECT_USER3` / `USER4` with `FETT263_SPECIAL_ABILITIES` | Works; our preview showed nothing |
| **Fuel Gauge** | Point it straight down | The blade turns into a battery meter, green to red | `BatteryLevel`, `BladeAngle` | Works with a full battery; lower levels not tried |
| **Combo** | Land clashes in quick succession | Each hit moves the color up a step; wait three seconds and it starts over | `IncrementWithReset`, `TimeSinceEffect`, `ColorSelect` | Counts up, but **did not reset** |
| **Comet** | Flick the blade | Each flick throws a bright streak to the tip | `SwingAcceleration`, `TransitionPulseL`, `TrWaveX` | **Did not fire** in the test; may be the test's simple motion |
| **Echo** | Clash | The blade shimmers for exactly as long as the clash sound lasts | `WavLen`, `NoisySoundLevel` | **Did not show** in the test |

This table is the test of the first sketches. The versions in the app came later: Combo, Comet, Echo and Two Spells were rebuilt and now play nearly alike in the preview and in ProffieOS's own code.

Two limits to be honest about in the app. A saber can't sense **where** it was hit: ProffieOS picks a spot at random. And clash strength depends on the board's tap setting, so High Striker needs tuning per saber.

Before any of these ship, the preview must match ProffieOS for them. Six of the 13 differed: Battle Scars uses a template the preview doesn't know (`MultiTransitionEffectL`), and Meltdown, Two Spells, Combo, Comet and Echo played differently. Some of that may be the comparison itself, so the first job is to find out which. Fixing the preview also improves imported designs.

Each blade is a style like today's seven, so a bench test image can be built from them the same way.

---

## The three guides

Short, with pictures from the app, on the site rather than on GitHub, and linked from the place where you'd need each one.

1. **First time** (5 minutes). What this is → pick a blade → ignite it, swing it, hit it → change the color → save it → share it. No hardware words.
2. **Casual** (15 minutes). Make a blade your own → how blades react → which saber do I have? → SD card or firmware, and which is right for you → put a deck on the card, step by step → sounds → if something goes wrong (sound cutting out: try another SD card first).
3. **Advanced**. Layers and routing → gestures and buttons → the seven (then more) interactive styles and how they're built → import an existing config → export, compile, back up and flash → what transfers to which board → reading and editing the generated code.

The current single long docs page becomes a searchable reference behind these. Flashing steps stay in the Flash Guide, which belongs to the hardware work.

---

## What we advertise, and what we know

**Confirmed** = seen on a real saber. **Compiles only** = built with the real toolchain, not run on a saber. **Unconfirmed** = neither.

| Feature | Status | Notes |
|---|---|---|
| Firmware config for the 89sabers V3.9 and V3.9-BT | **Confirmed** | 2026-12-23, one board of each, 11 presets. Early audio dropouts were traced to one SD card (3 of 24 light-ups, against 0 of 24 with another card). Bluetooth after a custom flash is untested |
| The seven interactive styles | **Confirmed** | Same boards and day |
| SD-card presets on the 89sabers V3.9-BT | **Confirmed** | 20-preset deck in use since 2026-09-30 |
| The SD-card looks matching their description | **Confirmed** for seven of eight | 2026-12-23, on KyberStation firmware on the V3.9-BT. The eighth picks one of the saber's own presets |
| Firmware config for a stock Proffieboard V3 or V2 | Compiles only | Main audience, so the most valuable board to confirm |
| The gallery presets as firmware | Compiles only | Colors and motion also compared with ProffieOS's own code |
| Color Boost and Tap force | Compiles only | Not judged one at a time on a blade |
| Staff, crossguard and other multi-blade setups | Compiles only / unconfirmed | Varies by setup; only the 89sabers setups have run |
| Sabertrio profile | Compiles only | Covers one of its four blades |
| SD-card presets on Sabertrio, KR and others | Unconfirmed | Likely, never tried |
| Xenopixel V3 export | Unconfirmed | Files are generated; no saber has read them |
| Flashing from the browser | Worked once | On one 89sabers V3.9, 2026-04-20. The dark saber of 2026-04-29 came from a `.iap` file, which fails with `dfu-util` too. The rebuilt version (2026-12-24) has not been tried on a saber |
| Sounds matching the saber | Unconfirmed | Preview only |
| CFX and Golden Harvest | Notes only | Not a file a saber can read |
| Windows and Linux | Unconfirmed | Developed and tested on a Mac |
| Phone and tablet editor | Works, incomplete | See finding 4 |
| 3D view | Works on this branch | Crashes on the live site until this is merged |
| Offline use | Does not work | Claim removed |

**Rule for the release:** the site says "confirmed" only for rows marked confirmed, and links to this list.

---

## The work, in order

Sizes: **S** small, **M** medium, **L** large. Each step ends with something you can look at, and nothing reaches the public site until you say so.

| # | Step | Size | Needs from you |
|---|---|---|---|
| 1 | **Ship the fixes** already on this branch. It also contains the hardware session's work (tap force setting, V3.9-BT marked as working), which is not on `main` yet and would go live too | S | OK to open a pull request and merge |
| 2 | **One blade look** for every screen, bigger stage, 3D camera | L | Pick the default look from side-by-side pictures |
| 3 | **Simple editor**, no splash, saber asked for at export; also phone and tablet basics (Save, Share, Undo) | L | Look at a mock-up first |
| 4 | **Readability:** text sizes, contrast, bigger targets, calmer status bar | M | — |
| 5 | **Presets:** shelves, full-word filters, favorites, save panel, export and import | L | — |
| 6 | **Preview gaps**, then the first six new blades: Duality, Hourglass, Kinetic Battery, Battle Scars, Meltdown, Calm | M–L | Choose the six |
| 7 | **Export in plain language:** "What do you have?" → one recommended path → steps | M | — |
| 8 | **Three guides** | M | Read them as a beginner would |
| 9 | **Remaining blades**, including the three that need rework, and presets built on them | M | — |
| 10 | **Speed:** load 3D, code and sound tools only when used | M | — |
| 11 | **Web stack upgrade** (Next.js 14 → current, React 19) | L | Separate go-ahead |
| 12 | **Release:** README, screenshots, repo description, changelog, final check of every row above | M | Version number and date |

Step 11 can be done before step 2 or after step 12. I suggest after: it changes nothing you can see, and it could delay everything else.

Hardware confirmation runs alongside in the bench session. The single most useful result would be a stock Proffieboard V3.

---

## Decisions for Ken

1. **Merge the fixes now?** Recommended: the live site's 3D button crashes the editor.
2. **Simple by default for new visitors, with an Advanced switch?** Recommended.
3. **Default blade look:** *To the eye* (richer color, recommended) or *On camera* (white core)?
4. **Remove the splash screen and first-run questions?** Recommended. The alien-text ticker would move to a setting, off by default.
5. **Which new blades first?** The six in step 6 are my suggestion.
6. **Is `kyberstation.com` yours?** It currently shows a GoDaddy page. If so, the app could live there.
7. **Turn on GitHub Discussions?** That fixes three dead links. Otherwise I'll remove them.
8. **Remove one unused package** (`@react-three/postprocessing`), the cause of the 3D crash? It changes `package.json`.
9. **Web stack upgrade:** after the release, before it, or not now?
