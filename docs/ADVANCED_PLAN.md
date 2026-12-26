# Plan: the best saber workshop there is

**Written:** 2026-12-23 · **Status:** A, B and C2–C4 are built on `feat/release-0.24` (not live). None of B or C has been tried on a saber or phone yet; the bench deck for that has one new feature per preset. C1 waits for that test.

**The rule for everything here:** it runs on a real board. A feature that only looks good on screen doesn't go in. The preview runs the exported code, so a feature built in the exporter shows up in both at once.

Sizes: **S** a few hours of work, **M** about a day, **L** several days.

## A. Finish what is already on screen

| | What | Size | State |
|---|---|---|---|
| A1 | **All 21 sliders**: noise, waves, blending two styles, tip color, emitter glow, hue, flicker, tilt and twist | M | Done, compared with ProffieOS |
| A2 | **Layers that are real.** Stack styles, accents and effects; each layer's order, strength and place on the blade reaches the saber | L | Done, compared with ProffieOS |
| A3 | **Routing to any slider.** Swing, sound, tilt, twist, battery, clash, blocks and gestures drive 24 sliders and the base color live | L | Done, compared with ProffieOS, not tried on a saber |
| A4 | **Each style's own sliders** for Fire, Plasma Storm, Gradient, Pulse, Unstable and Blade Charge | S | Done |
| A5 | **Prop file picker** that changes the export, with the props ProffieOS 7.12 really has | M | Done |
| A6 | **Small gaps:** Unstable Kylo's sparks, Darksaber in the style list, one name for each thing | S | Done |

## B. New, and as far as we know in no other saber tool

| | What | Size |
|---|---|---|
| B1 (done) | **Reactions.** Build your own interactive blade in plain sentences: *When* I swing hard / clash three times / point down / twist / it gets loud / the battery is low, *do* a flash, color change, spark, wave or glow, *here* on the blade, *for this long*. No code. Our 24 interactive blades become starting points you can take apart | L |
| B2 (done) | **Phases.** Several complete looks in one preset, switched on the saber itself. Each phase has its own style, colors and reactions | M |
| B3 (done) | **Ignition builder.** Chain and overlap steps (wipe, wave, sparks, pause, color) on a timeline and drag them until it feels right | M |
| B4 (done) | **Live code.** Type ProffieOS code beside the blade and see it change as you type, with errors marked at the spot | M |

## C. The app and the real saber together

| | What | Size | Needs |
|---|---|---|---|
| C1 | **Live link over USB.** Connect the saber, move a color slider, and the real blade follows. Also change presets and set off effects from the app | L | Tests on your saber. The V3.9-BT accepts preset commands over USB; how smoothly it can follow a slider is unknown |
| C2 (built) | **Match the sound.** Ignition and effects last exactly as long as the sound file on the card | S | One listening test |
| C3 (built) | **Phone as hilt.** Open your design on a phone and swing the phone. Good for showing a blade to someone without a saber | M | Works on an Android phone in Brave (2026-12-26); an iPhone is open |
| C4 (done) | **What it costs.** Firmware space and battery time for each layer and reaction, before you build | M | |

## Also built

- 53 looks for clash, blast, stab, lockup, drag, melt, lightning, the Force and swings; 12 more ignitions and 9 more retractions; 38 original presets.
- **Swing sound tuning**, written to `smoothsw.ini` in the font's folder.
- `scripts/mixed-cases.mjs` mixes all features at random for both hardware checks.

## Later

Crossguards, staffs and crystal chambers with their own style per blade (needs hardware we don't have), and recording a motion to replay on every design.

## Next

1. Try the bench deck on the gray saber. `WavLen<EFFECT_IGNITION>` (C2) is the least certain part.
2. Release 0.24.0, once Ken says so.
3. C1, the live link over USB.
