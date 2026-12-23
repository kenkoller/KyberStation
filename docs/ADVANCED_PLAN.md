# Plan: the best saber workshop there is

**Written:** 2026-12-23 · **Status:** sliders done, the rest waits for Ken's order of work.

**The rule for everything here:** it runs on a real board. A feature that only looks good on screen doesn't go in. The preview runs the exported code, so a feature built in the exporter shows up in both at once.

Sizes: **S** a few hours of work, **M** about a day, **L** several days.

## A. Finish what is already on screen

| | What | Size | State |
|---|---|---|---|
| A1 | **All 21 sliders**: noise, waves, blending two styles, tip color, emitter glow, hue, flicker, tilt and twist | M | Done, compared with ProffieOS |
| A2 | **Layers that are real.** Stack styles, accents and effects; each layer's order, strength and place on the blade reaches the saber | L | Done, compared with ProffieOS |
| A3 | **Routing to any slider.** Let swing, sound, tilt, twist, battery or a button drive any slider live. Today only Shimmer stays live, on six styles | L | A1 made this possible |
| A4 | **Each style's own sliders** for Fire, Plasma Storm, Gradient, Pulse, Unstable and Blade Charge | S | Not exported today |
| A5 | **Prop file picker** that changes the export, with the props ProffieOS 7.12 really has | M | Ignored today |
| A6 | **Small gaps:** Unstable Kylo's sparks, Darksaber in the style list, one name for each thing | S | |

## B. New, and as far as we know in no other saber tool

| | What | Size |
|---|---|---|
| B1 (done) | **Reactions.** Build your own interactive blade in plain sentences: *When* I swing hard / clash three times / point down / twist / it gets loud / the battery is low, *do* a flash, color change, spark, wave or glow, *here* on the blade, *for this long*. No code. Our 24 interactive blades become starting points you can take apart | L |
| B2 | **Phases.** Several complete looks in one preset, switched on the saber itself. Each phase has its own style, colors and reactions | M |
| B3 | **Ignition builder.** Chain and overlap steps (wipe, wave, sparks, pause, color) on a timeline and drag them until it feels right | M |
| B4 | **Live code.** Type ProffieOS code beside the blade and see it change as you type, with errors marked at the spot | M |

## C. The app and the real saber together

| | What | Size | Needs |
|---|---|---|---|
| C1 | **Live link over USB.** Connect the saber, move a color slider, and the real blade follows. Also change presets and set off effects from the app | L | Tests on your saber. The V3.9-BT accepts preset commands over USB; how smoothly it can follow a slider is unknown |
| C2 | **Match the sound.** Ignition and effects last exactly as long as the sound file on the card | S | One listening test |
| C3 | **Phone as hilt.** Open your design on a phone and swing the phone. Good for showing a blade to someone without a saber | M | A try on a real phone |
| C4 | **What it costs.** Firmware space and battery time for each layer and reaction, before you build | M | |

## Later

**Swing sound tuning:** the old Layers page had SmoothSwing settings that went nowhere. ProffieOS reads them from `smoothsw.ini` in each font folder, so they belong with the font and could be written there.

Crossguards, staffs and crystal chambers with their own style per blade (needs hardware we don't have), and recording a motion to replay on every design.

## Suggested order

1. **A2–A6**, so nothing in Advanced is unfinished.
2. **B1 Reactions**, the feature to be known for. Then B2.
3. **C2 and C1**, with short bench tests.
4. B3, B4, C3, C4.

**The release:** 0.24.0 can go out after step 1. It already has the simple editor, gallery, guides and 24 interactive blades. Step 2 onward makes a 0.25 with one clear headline.
