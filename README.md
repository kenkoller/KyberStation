# KyberStation

### 🪐 [**Open KyberStation →**](https://kenkoller.github.io/KyberStation/)

**No install. Works in any modern browser.** The full editor is on desktop; phones and tablets get a smaller one.

[![CI](https://github.com/kenkoller/KyberStation/actions/workflows/ci.yml/badge.svg)](https://github.com/kenkoller/KyberStation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Feedback Welcome](https://img.shields.io/badge/feedback-welcome-brightgreen.svg)](https://github.com/kenkoller/KyberStation/issues/new/choose)

**Quick links:** [🚀 Try it](https://kenkoller.github.io/KyberStation/) · [Features](https://kenkoller.github.io/KyberStation/features) · [Showcase](https://kenkoller.github.io/KyberStation/showcase) · [Changelog](https://kenkoller.github.io/KyberStation/changelog) · [FAQ](https://kenkoller.github.io/KyberStation/faq) · [Gallery](https://kenkoller.github.io/KyberStation/gallery)

![Twelve blade styles rendering live, Stable, Unstable, Fire, Pulse, Plasma, Aurora, and more](apps/web/public/marketing/style-grid.gif)

**Visual blade style editor, real-time simulator, and ProffieOS config generator for custom lightsabers.**

**Free · browser-based · MIT licensed · no accounts · no backend · hobby project · beta**

> **57** styles · **22** effects · **19+13** ignition/retraction animations · **510** presets · **~10,000** automated tests

Design and visualize blade styles for many boards. Export ProffieOS `config.h` firmware for **stock Proffieboard V3** (the compile-and-flash path, documented in [`docs/FLASH_GUIDE.md`](docs/FLASH_GUIDE.md); not yet bench-confirmed on a stock board, see the [compatibility matrix](docs/HARDWARE_COMPATIBILITY.md)) and **ProffieOS Runtime Presets** for SAVE_PRESET sabers like 89sabers, Sabertrio, KR Sabers — Phase A (reorder/rename/duplicate factory presets) + Phase C (custom colors and timing via the `advanced` verb), no firmware flash required and bench-validated on the 89sabers V3.9-BT (2026-05-16 through 05-19). Also: real SD-card files for **Xenopixel V3** (constrained effect subset). For **CFX**, **Golden Harvest**, and other boards, KyberStation generates design-reference notes only — not flashable firmware. **Note:** custom firmware was confirmed on the 89sabers V3.9 and V3.9-BT on 2026-12-23, one board of each. Other vendor boards are untested, so back up first; runtime presets are the easier path where the saber supports them. KyberStation's in-app deliverability panel tells you exactly what transfers to your saber before you export. Runs in the browser on desktop, tablet and phone.

> Think "DAW for lightsabers", if GarageBand let you design blade animations instead of music tracks.

> **Still a beta.** KyberStation is a **design tool first**: visual editor + simulator + ProffieOS code generator. To flash a generated config to a real Proffieboard, use the documented `dfu-util` workflow in [`docs/FLASH_GUIDE.md`](docs/FLASH_GUIDE.md). The in-browser WebUSB FlashPanel is experimental; see the Flash section below.

**Docs:** [Your first blade](https://kenkoller.github.io/KyberStation/docs/first-blade) · [Put it on your saber](https://kenkoller.github.io/KyberStation/docs/on-your-saber) · [Go further](https://kenkoller.github.io/KyberStation/docs/advanced) · [Reference](https://kenkoller.github.io/KyberStation/docs) · [Routing](docs/user-guide/README.md) · [Flash Guide](docs/FLASH_GUIDE.md) · [Hardware compatibility](docs/HARDWARE_COMPATIBILITY.md) · [Changelog](CHANGELOG.md)

## Features

### Blade Engine

- **57 blade styles**. Twenty-four react to how you hold, swing and hit: Rolling Star, Fury, Kyber Dial, Sound Meter, Storm, Resonance, Heartbeat, Duality, Hourglass, High Striker, Kinetic Battery, Battle Scars, Meltdown, Zen, Frequency, Comet, Living Darksaber, Dragon's Breath, Ghost, Light Painter, Two Spells, Fuel Gauge, Combo and Echo (the last four haven't been tried on a saber yet). The rest: Stable, Unstable, Fire, Pulse, Rotoscope, Gradient, Photon, Plasma, Crystal Shatter, Aurora, Cinder, Prism, Painted, Image Scroll, Gravity, Data Stream, Ember, Automata, Helix, Candle, Shatter, Neutron, Torrent, Moire, Cascade, Vortex, Nebula, Tidal, Mirage, Darksaber, Sith Flicker, Blade Charge, Tempo Lock
- **Over 50 looks for effects and swings**. Clash, Blast, Stab, Force, Lockup, Drag, Melt, Lightning and swings each have a plain version and a choice of others: a clash that cracks the blade and heals, a blast that bounces between hilt and tip, a lockup that builds heat and vents it, a swing that leaves an afterimage (none tried on a saber yet)
- **32 ignitions + 23 retractions** at seven paces or one you draw, as long as your font's sound if you like, or built from your own steps on a timeline (the newer ones haven't been tried on a saber yet)
- Multi-directional layer compositing with per-segment effect scoping
- Headless engine, zero DOM dependencies, runs in browser, tests, or Electron

### Combat Effects (live-triggerable, sustained or one-shot)

<img src="apps/web/public/marketing/lockup-loop.gif" alt="Lockup effect, sustained warm pulses where blades cross" width="600" />

- **Click-to-trigger** every effect the saber has from the action bar (Clash, Lockup, Blast, Stab) or keyboard (`C`, `L`, `B`, `S`), each with a choice of looks
- **Sustained effects** (Lockup, Drag, Melt) hold while the trigger is held, the visualizer shows the live held state
- **Spatial placement**, blast position + radius, lockup pivot point, drag tail length all configurable
- **Live routing**, let any of 18 sources (swing, tilt, twist, sound, battery, time, clash, lockup, ignition, retraction, blaster and lightning blocks, twist flick, stab and more) move 24 sliders and the base color on the saber itself: click, drag, or write a formula

### Build your own (Advanced)

New in the next release. Everything here is compiled for a real board and compared with ProffieOS's own rendering, but none of it has been tried on a saber yet.

- **Layers**, stack colors and other styles on the blade, still or moving with tilt, sound or swings
- **Reactions**, plain sentences such as "when it points down, turn red" or "when I hold still, fill up"
- **Phases**, several complete looks in one preset, switched on the saber by hits, blocks, the Force or color change
- **Ignition builder**, chain and overlap wipes, waves, sparks and flashes on a timeline
- **Live code**, write ProffieOS style code beside the blade, with mistakes marked and names completed as you type
- **What it costs**, firmware space and battery time before you build, down to each layer
- **Phone as hilt**, open your blade on a phone and swing the phone

### Code Generation
- AST-based ProffieOS C++ code emitter, balanced angle brackets, valid template nesting
- Full config.h generation with Layers<>, BlastL<>, InOutTrL<>, transitions, functions
- ProffieOS 7.x compilation validated via arduino-cli (23-preset config, 264 KB / 52% flash)
- Correct `SaberBase::` enum prefixes, `maxLedsPerStrip` placement, `CONFIG_PROP` section separation
- **Xenopixel `fontconfig.ini` + `config.ini` emitter** — real SD card config file generation for Xenopixel V3 boards, firmware-version-aware format output

### Multi-Board Support (16 boards)
- Proffieboard V2.2, V3.9, Lite, and Clone variants
- CFX, Golden Harvest V3/V4, Verso
- Xenopixel V2/V3, LGT, Asteria, Darkwolf, DamienSaber
- Board capability matrices with compatibility scoring per preset
- **Xenopixel V3 configuration mode (constrained 8-effect subset)** — visual blade effect picker (8 of ~25 firmware effects: Fire, Steady, Unstable, Rainbow, Candy, Crack, Pulse, Flashing), ignition style picker (12 of ~50 firmware ignitions), motion control panel, global settings panel, live config preview, and SD card ZIP export. Clash/lockup/blast colors and shimmer don't transfer to Xenopixel firmware (limitation of the format, not KyberStation).
- **Accurate Xenopixel blade previews** — 8 engine style implementations + 10 ignition animations that approximate what real Xenopixel V3 firmware produces on hardware
- **Proffie-to-Xenopixel compatibility dialog** — switch boards and see which Xenopixel effect best matches your current ProffieOS style, with human-readable degradation notes (automatic config conversion planned for a future release)
- **Xenopixel SD card import** — parse existing `fontconfig.ini` + `config.ini` files to reconstruct editable presets in KyberStation
- **Firmware version awareness** — 5 Xenopixel firmware versions (1.0 through 1.4.0) with version-specific config format and capability gating
- **Battery selector with manufacturer-spec discharge warnings**, pick from a catalog of common 18650 + 21700 cells; Hardware panel surfaces a safety warning when configured LED count exceeds the cell's continuous-discharge headroom
- **Vendor-reality blade length captions**, Hardware panel flags when configured LED count diverges from typical vendor practice for a given inch length

### Flashing your saber

> **The recommended path for v1.0 is the `dfu-util` command-line workflow** documented in [`docs/FLASH_GUIDE.md`](docs/FLASH_GUIDE.md). It includes a mandatory backup step that turns "I just bricked my saber" into "I just lost 30 seconds." Most Proffieboard owners already have a terminal and `arduino-cli` installed; this workflow takes about 10 minutes the first time and two commands every time after.

**Quick overview of the dfu-util path:**
1. Design your saber in KyberStation, export `config.h` from the OUTPUT panel.
2. Drop it into a ProffieOS source tree, point `ProffieOS.ino` at it, compile with `arduino-cli`.
3. Take `ProffieOS.ino.dfu` from the build folder (not the `.iap`, which won't boot), enter DFU mode, **back up your existing firmware**, flash with `dfu-util`.

Full step-by-step instructions, vendor-customized-board warnings (89sabers, KR, Saberbay), and recovery procedure live in [FLASH_GUIDE.md](docs/FLASH_GUIDE.md). For per-chassis compatibility status (which vendor sabers are bench-confirmed vs TBD vs known-not-working under each delivery path), see the public [hardware compatibility matrix](docs/HARDWARE_COMPATIBILITY.md) — community-PR-able as more boards get tested. **89sabers V3.9-BT owners:** see [`docs/research/PROFFIE_V39BT_FLASH_FEASIBILITY.md`](docs/research/PROFFIE_V39BT_FLASH_FEASIBILITY.md) — custom firmware works on this chassis since 2026-12-23 (one board tested; the 11 earlier failures came from our own flashing recipe, see [FLASH_GUIDE §11](docs/FLASH_GUIDE.md#11-vendor-customized-boards)). The runtime-preset Card Writer is easier, keeps the factory firmware, and stays the recommended workflow.

**WebUSB FlashPanel (experimental, v1.0):**
- KyberStation also includes a one-click in-browser WebUSB FlashPanel.
- The protocol is implemented and verified against a comprehensive mock test suite, but on real hardware the manifest phase has a known issue that can leave the chip stuck in DFU mode after a successful write, particularly on vendor-customized boards (89sabers, KR, Saberbay, Vader's Vault).
- For v1.0, the FlashPanel is shipped behind an **EXPERIMENTAL** badge with a 3-checkbox disclaimer gate: you must acknowledge **(1)** responsibility for the flash, **(2)** that you have backed up your existing firmware via `dfu-util`, and **(3)** that you have a recovery plan. Proceed remains disabled until all three are checked.
- **Use the dfu-util workflow as your reliable path; treat the FlashPanel as an experiment.** The mandatory-backup acknowledgement turns "I just bricked my saber" into "I just lost 30 seconds."
- The manifest-phase fix is planned for a future stabilization release.

**Help us improve hardware coverage.** If you flash your saber and hit anything unexpected, please file a [hardware report](https://github.com/kenkoller/KyberStation/issues/new?template=hardware_report.md) with your saber vendor, board variant, OS, and what happened.

### Blade Topologies (8 configurations)
- Single, Staff, Crossguard, Triple, Quad-Star, Inquisitor Ring, Split Blade, Accent LEDs
- Per-segment effect scoping, ring rotation, configurable blade lengths (24"–40")

### Sound System
- Sound font parser and Web Audio playback engine
- SmoothSwing pair crossfade simulation
- **13 stackable audio filters**, LP/HP/BP, distortion, reverb, delay, tremolo, chorus, flanger, phaser, bitcrusher, pitch shift, compressor
- Dynamic filter parameters driven by swing speed, blade angle, twist, LFO, or noise
- 6 built-in filter chain presets

### User Presets & Collections
- One-click **Save Preset** from the action bar, snapshots the current config to your local library with auto-named entries
- "My Presets" sidebar section in the gallery with click-to-load, delete, and color swatches
- Save any blade configuration as a reusable preset in your personal library
- Tag, search, sort, duplicate, and organize presets
- Export/import preset collections as `.kyberstation-collection.json` bundles
- Thumbnail auto-capture from the blade canvas (engine-rendered MiniSaber preview)

### Font Library
- Directory picker scans your local sound font collection (Chromium browsers)
- Auto-detects format (Proffie, CFX, Generic), SmoothSwing pairs, completeness
- Load, pair with presets, and persist folder selection across sessions via IndexedDB

### Saber Profiles & Card Presets
- Create named saber profiles with multiple card configs ("Dueling Set", "Display Set")
- **Inline rename + private workbench notes + description** per profile, keep build journals or vendor notes attached to a saber without exposing them in the generated config
- **Click-to-rename card presets** in the queue, quick relabel without opening a modal
- One-click **Add to Queue** from the action bar, drops the current config into the active profile's card queue with auto-generated name
- Card Preset Composer, add from Gallery, My Presets, or current editor state
- 4 built-in starter templates (OT Essentials, Prequel Collection, Dark Side Pack, Dueling Minimalist)
- Storage budget estimation per preset entry with real font sizes when library connected
- SD Card Writer, generate a ZIP with config.h and font directories, ready to extract

### Gallery

<img src="apps/web/public/marketing/color-cycle.gif" alt="A blade cycling through eight canonical saber colors" width="600" />

- **510 presets** across canon, Legends, kinetic-style cuts, and pop-culture sources (LOTR, Marvel, DC, Zelda, mythology, anime, gaming, kids' cartoons, Power Rangers, mascots)
- **Grid view as default** with view toggle, color/style/era filter rail, click-to-open detail modal showing full config + load/share actions
- Every preset is `continuity`-tagged so you can filter to just canon
- Surprise Me randomizer pulls from the full ignition + retraction + modulation catalogs

### Sharing
- Kyber Code system, compact config URLs with deflate compression + base64url encoding
- Single config, preset collection, and card template import/export
- Animated GIF export (idle hum loop + ignition cycle) and 1200×675 share-card PNG with QR scan-to-open

### Accessibility
- Reduced motion auto-sync from OS `prefers-reduced-motion`
- Keyboard-only drag-and-drop alternative (Alt+Arrow keys)
- ARIA labels, focus traps, and color-only indicator text fallbacks
- Responsive grid layouts, 44px minimum touch targets

### Desktop Workbench Layout
- Horizontal blade canvas with multi-column panel workspace below
- Responsive 1–4 column grid (adapts to viewport width)
- Drag-and-drop panel reordering between columns via HTML5 DnD
- Saveable layout presets, create, load, delete custom arrangements
- Header bar with undo/redo, FPS counter, share (Kyber Code), global pause, settings

### Mobile Shell
- **Vertical-stack layout with sidebar drawer** at 375px and up, purpose-built for phones, not a squashed desktop
- Bottom tab bar for primary navigation between editor, gallery, and saved sabers
- Color, style and effect tuning. Saving presets, sharing and the full undo history are desktop-only for now

### Marketing Pages
- **`/features`**, long-form ledger of 10 feature pillars with deep-link anchors and inline ProffieOS code peeks
- **`/showcase`**, curated 20-saber tour grouped JEDI / SITH / STYLE / CROSS, click-through to editor via Kyber Code
- **`/changelog`**, auto-rendered from `CHANGELOG.md` with per-release anchors
- **`/faq`**, 13 entries answered in the humble hobby-project tone, native `<details>`/`<summary>`

### Visualization Stack & Debug Mode
- 13 toggleable analysis layers below the blade canvas (pixel strip, R/G/B channels, luminance, power draw, hue, saturation, effect overlay, swing response, transition progress, storage budget)
- Per-pixel debug overlay: hover for RGB/hex/HSL/mA/SW color name, click to pin info cards, range selection
- Visualization toolbar with quick-toggle icons for each layer

### Fullscreen Preview
- Immersive blade preview with auto-hiding controls
- Horizontal and vertical blade orientations
- Mobile device motion support (accelerometer/gyroscope drives swing speed and blade angle)
- Full keyboard shortcut support for effect triggers

### Settings & Customization
- Performance tiers: Full, Medium, Lite (via CSS class system)
- Aurebesh mode: Off, Labels, Full (toggle all UI text to Star Wars script)
- UI sounds: Star Wars-style beep/chirp feedback with Web Audio synthesis (default off)
- 30 scene themes (9 base + 21 extended) with material, corner, border, and ambient properties
- Global pause toggle freezes all animations app-wide
- Undo/redo with 50-entry history and human-readable labels

## Status

![KyberStation editor, workbench with blade preview, sidebar, and analysis rail](apps/web/public/og-hero.png)

The latest tagged release is v0.23.1 (2026-05-17). Work since then is listed under
"Unreleased" in the [CHANGELOG](CHANGELOG.md), along with the full history.

**What has run on a real saber:** KyberStation firmware configs on an 89sabers V3.9 and
an 89sabers V3.9-BT (one board of each, 11 presets, 2026-12-23), and runtime presets from
the SD card on the V3.9-BT.
Everything else is checked by compiling it or by automated tests, not on hardware. The
[compatibility matrix](docs/HARDWARE_COMPATIBILITY.md) has the details, and reports from
other sabers are very welcome.

## Quick Start

### Prerequisites
- Node.js 20+
- pnpm 9+

### Install & Run

```bash
git clone https://github.com/kenkoller/KyberStation.git
cd KyberStation
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. You'll
land on the identity page, click **Open Editor** to start building, **Launch
Wizard** for a guided 4-step setup, or **Browse Gallery** to jump straight
to curated presets.

## Development

```bash
pnpm dev              # Start dev server
pnpm build            # Build all packages + app
pnpm test             # Run all tests (Vitest)
pnpm test:engine      # Engine tests only
pnpm test:codegen     # Codegen tests only
pnpm typecheck        # TypeScript strict check
```

## Architecture

Monorepo powered by pnpm workspaces. Engine-first design, the simulation engine is the source of truth, and the UI is a thin rendering layer.

```
kyberstation/
├── apps/web/                   # Next.js 14 web application (App Router, static export)
│   ├── app/                    # Pages: landing, editor, docs, share-link handler
│   ├── components/             # Editor panels, shared UI, layout shells
│   ├── hooks/                  # useBladeEngine, useHardwarePreview, useAnimationFrame, etc.
│   ├── stores/                 # Zustand stores (blade, ui, layout, history, presets, audio, …)
│   └── lib/                    # Config I/O, Kyber Code encoding, SD-card export, WebUSB flash
├── packages/engine/            # Headless blade simulation engine
│   ├── styles/                 # 57 style implementations
│   ├── effects/                # 22 effect types
│   ├── ignition/               # 19 ignition + 13 retraction animations
│   ├── modulation/             # Modulation routing (modulators, bindings, sampler)
│   ├── templateEval/           # Bridge to the ProffieOS template interpreter
│   └── motion/                 # Motion simulation
├── packages/template-eval/     # ProffieOS C++ template parser + per-LED interpreter
├── packages/codegen/           # AST-based ProffieOS C++ generator, runtime presets.ini + Xenopixel emitters
├── packages/presets/           # Character preset library (510 presets, all eras)
├── packages/sound/             # Sound font parser, player, filter chain
├── packages/boards/            # 16 board profiles + compatibility scoring
├── packages/hardware-profiles/ # Vendor chassis profiles (pin maps, blade topology, prop defines)
├── scripts/                    # Local build/dev runners, hardware-test bench scripts
└── docs/                       # Flash guide, compatibility matrix, user guide, research
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript (strict mode) |
| UI | React 18, Tailwind CSS, Radix UI |
| State | Zustand |
| Rendering | HTML5 Canvas 2D |
| Audio | Web Audio API |
| Code Generation | Custom AST → C++ emitter |
| Storage | IndexedDB (Dexie.js), fonts, presets, profiles, library handles |
| Testing | Vitest + React Testing Library |
| Build | pnpm workspaces (Turborepo optional) |

## Feedback

KyberStation is a hobby project built by one person. Outside pull requests are
not currently accepted while the project is still taking shape, this policy
will likely change as things stabilize. In the meantime, bug reports, feature
ideas, and style requests are the most useful way to help.

- **Bug reports**, [File an issue](https://github.com/kenkoller/KyberStation/issues/new?template=bug_report.md)
- **Feature requests**, [File an issue](https://github.com/kenkoller/KyberStation/issues/new?template=feature_request.md)
- **New blade styles or presets**, [File a style request](https://github.com/kenkoller/KyberStation/issues/new?template=style_request.md)
- **Fett263 / ProffieOS configs that don't import cleanly**, [Report a failing import](https://github.com/kenkoller/KyberStation/issues/new?template=import_failure.md) — KyberStation also surfaces a "Report this snippet" link directly in the import banner when warnings fire. Real failing snippets are the fastest way Fett263 import coverage expands.
- **Hardware reports** (board / OS / browser combinations we haven't validated), [File a hardware report](https://github.com/kenkoller/KyberStation/issues/new?template=hardware_report.md)
- **Questions**, [Ask in an issue](https://github.com/kenkoller/KyberStation/issues/new)

The [Contributing Guide](docs/CONTRIBUTING.md) documents the repo structure and
how new styles, effects, boards, and presets are added, useful reference even
if you can't submit a PR yet. This project follows a [Code of Conduct](CODE_OF_CONDUCT.md).

## License

**KyberStation** itself is [MIT](LICENSE)-licensed.

### Upstream acknowledgements

- **ProffieOS** (the firmware this tool targets) is licensed under
  [GNU GPL-3.0](LICENSES/ProffieOS-GPL-3.0.txt). KyberStation does not
  contain any ProffieOS source code; it emits C++ configs intended to be
  compiled *into* ProffieOS. When a user compiles a generated config and
  distributes the resulting firmware, GPL-3.0 obligations apply to that
  combined work, most importantly, the Corresponding Source (including
  the generated config) must be made available to recipients.
  KyberStation's emitter includes a GPL-3.0 attribution header in every
  generated `config.h` to make this relationship explicit.
- **Community style snippets** committed under
  `packages/codegen/tests/fixtures/fett263/` are GPL-3.0 derivatives of
  ProffieOS examples (mostly Fett263's published style library). They are
  kept in a dedicated subdirectory with their own attribution comments;
  see that folder's `README.md` for the contribution policy. The rest of
  KyberStation remains MIT.

### Credits & Thanks

KyberStation stands on the shoulders of years of saber-community work. Massive thanks to:

- **[Fredrik Hübinette](https://fredrik.hubbe.net/)**, creator of ProffieOS and the Proffieboard hardware. Without ProffieOS, this tool wouldn't exist. The whole Neopixel saber community owes him.
- **[Fett263](https://fett263.com/)**, the Style Library, edit-mode conventions, dual-mode ignition pattern, and prop file work that KyberStation's codegen targets. Most of what KyberStation generates is a visual editor for things Fett263 figured out.
- **The [Crucible](https://crucible.hubbe.net/) and Proffieboard communities**, the Q&A archive, the troubleshooting threads, the patient answers to beginner questions. Real reference material.
- **The saber vendors** (89sabers, KR Sabers, Saberbay, Vader's Vault, and others), for shipping the hardware that makes this hobby possible.
- **The font makers** (Kyberphonic, Greyscale, and the many ProffieOS-format font authors), the audio half of every saber.

KyberStation is a hobby project. It exists because of the work above.
