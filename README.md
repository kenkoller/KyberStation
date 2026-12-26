# KyberStation

### 🪐 [**Open KyberStation →**](https://kenkoller.github.io/KyberStation/)

**No install.** Made for Chrome, Edge and Brave on a computer; phones and tablets get a smaller editor. We last looked at it in Safari and Firefox in April 2026.

[![CI](https://github.com/kenkoller/KyberStation/actions/workflows/ci.yml/badge.svg)](https://github.com/kenkoller/KyberStation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Feedback Welcome](https://img.shields.io/badge/feedback-welcome-brightgreen.svg)](https://github.com/kenkoller/KyberStation/issues/new/choose)

**Quick links:** [🚀 Try it](https://kenkoller.github.io/KyberStation/) · [Guides](https://kenkoller.github.io/KyberStation/docs) · [Changelog](https://kenkoller.github.io/KyberStation/changelog) · [FAQ](https://kenkoller.github.io/KyberStation/faq) · [Gallery](https://kenkoller.github.io/KyberStation/gallery)

![Twelve blade styles in the preview, Stable, Unstable, Fire, Pulse, Plasma, Aurora, and more](apps/web/public/marketing/style-grid.gif)

**Visual blade style editor, real-time simulator, and ProffieOS config generator for custom lightsabers.**

**Free · browser-based · MIT licensed · no accounts · no backend · hobby project · beta**

Design a blade, watch it move, and take it to your saber:

- **Proffieboard, with new firmware:** a `config.h` for ProffieOS 7.x. Confirmed on an 89sabers V3.9 and an 89sabers V3.9-BT, one board of each (2026-12-23). A plain Proffieboard V3 or V2 should work, and the files compile for both, but nobody has tried one yet.
- **Proffieboard, without new firmware:** presets on the SD card. They carry the colors and timing, and leave out how a blade moves and reacts. Confirmed on the 89sabers V3.9-BT only.
- **Xenopixel V3:** files for the SD card with the closest looks it has. Not tried on a real one yet.
- **CFX, Golden Harvest and others:** notes to copy from, not a file the saber can read.

The [compatibility matrix](docs/HARDWARE_COMPATIBILITY.md) has the details, and the app tells you before you export what reaches your saber. Back up your saber first.

> Think "DAW for lightsabers", if GarageBand let you design blade animations instead of music tracks.

> **Still a beta.** KyberStation is a **design tool first**: visual editor + simulator + ProffieOS code generator. It can also put a design on a Proffieboard V3 straight from the browser. That is new; the part about it below says how far it has been tested.

**Docs:** [Your first blade](https://kenkoller.github.io/KyberStation/docs/first-blade) · [Put it on your saber](https://kenkoller.github.io/KyberStation/docs/on-your-saber) · [Update mode (DFU)](https://kenkoller.github.io/KyberStation/docs/update-mode) · [Go further](https://kenkoller.github.io/KyberStation/docs/advanced) · [Reference](https://kenkoller.github.io/KyberStation/docs) · [Routing](docs/user-guide/README.md) · [Flash Guide](docs/FLASH_GUIDE.md) · [Hardware compatibility](docs/HARDWARE_COMPATIBILITY.md) · [Changelog](CHANGELOG.md)

## Features

### Blade Engine

- **Blade styles**. Twenty-four react to how you hold, swing and hit: Rolling Star, Fury, Kyber Dial, Sound Meter, Storm, Resonance, Heartbeat, Duality, Hourglass, High Striker, Kinetic Battery, Battle Scars, Meltdown, Zen, Frequency, Comet, Living Darksaber, Dragon's Breath, Ghost, Rainbow Rings, Two Spells, Fuel Gauge, Combo and Echo (the last four haven't been tried on a saber yet). The rest: Stable, Unstable, Fire, Pulse, Rotoscope, Gradient, Photon, Plasma, Crystal Shatter, Aurora, Cinder, Prism, Painted, Light Painting, Gravity, Data Stream, Ember, Automata, Helix, Candle, Shatter, Neutron, Torrent, Moire, Cascade, Vortex, Nebula, Tidal, Mirage, Darksaber, Sith Flicker, Blade Charge, Tempo Lock
- **Light painting**, words and pictures in the air. Type a word or pick a picture, press the blast button, and the next swing writes it for a photo with a long exposure in a dark place. Until then the blade stays dark. The preview shows that photo, from the same dots and the same angle rule as on the saber (our 89sabers V3.9-BT wrote HELLO THERE on 2026-12-26; pictures not tried yet)
- **Looks for effects and swings**. Clash, Blast, Stab, Force, Lockup, Drag, Melt, Lightning and swings each have a plain version and a choice of others: a clash that cracks the blade and heals, a blast that bounces between hilt and tip, a lockup that builds heat and vents it, a swing that leaves an afterimage (none tried on a saber yet)
- **Ignitions and retractions** at seven paces or one you draw, as long as your font's sound if you like, or built from your own steps on a timeline (the newer ones haven't been tried on a saber yet)
- Multi-directional layer compositing with per-segment effect scoping
- Headless engine, zero DOM dependencies, runs in the browser and in tests

### Combat Effects (live-triggerable, sustained or one-shot)

<img src="apps/web/public/marketing/lockup-loop.gif" alt="Lockup effect, sustained warm pulses where blades cross" width="600" />

- **Click-to-trigger** every effect the saber has from the action bar or the keyboard (`C`, `L`, `B`, `S` and more), each with a choice of looks
- **Sustained effects** (Lockup, Drag, Melt) hold while the trigger is held, the visualizer shows the live held state
- **Spatial placement**, blast position + radius, lockup pivot point, drag tail length all configurable
- **Live sliders**, let many sources (swing, tilt, twist, sound, battery, time, clash, lockup, ignition, retraction, blaster and lightning blocks, twist flick, stab and more) move the sliders and the base color on the saber itself: click, drag, or write a formula

### Build your own (Advanced)

New in 0.24. It is compiled for a real board and compared with ProffieOS's own rendering. Three blades on our 89sabers V3.9-BT use it since 2026-12-25 and work: Hit Points (phases), Collider (layers and reactions) and Gravitas (live sliders). Most of the triggers, actions and signals, the ignition builder and live code have not been tried on a saber yet.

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
- Checked by building it for the real chips (Proffieboard V3 and V2) with ProffieOS 7.12. A range of designs is built again on every change. ProffieOS 8 has not been looked at yet
- Correct `SaberBase::` enum prefixes, `maxLedsPerStrip` placement, `CONFIG_PROP` section separation
- **Xenopixel V3 files** — `fontconfig.ini` and `config.ini` for the SD card (not tried on a real one yet)

### Boards

- **Proffieboard V3.9 and V2.2**: firmware configs, live sliders included. A V2 has half the space of a V3
- **Xenopixel V3**: pick one of 8 blade effects and 12 ignitions, set the motion controls, and download the files for the SD card. You can also open an existing `fontconfig.ini` and `config.ini`. Clash, lockup and blast colors and shimmer don't carry over. **Not tried on a real one.** Manuals we found number the effects differently from our source, so a file may pick another look on your saber
- **CFX, Golden Harvest and others**: design here and download notes
- **Battery warning**: pick your battery, and the Hardware panel says when the blade asks for more than it can give
- **Blade lengths**: makers fit different numbers of LEDs in the same length, so set yours

### Putting it on your saber

**With one button**, for a Proffieboard V3, in Chrome or Edge on a computer. Plug the saber in, press **Connect my saber**, and the app builds the software in your browser, keeps a copy of the old one, and puts yours on. Nothing to install. [Step by step](https://kenkoller.github.io/KyberStation/docs/on-your-saber#one-button).
- It worked on one saber, our 89sabers V3.9-BT, from Chrome on a Mac: 19 presets, built by the browser, on the saber in under a minute (2026-12-26). No other saber, and no Windows or Linux computer, has been tried yet.
- **Put the old software back** brings back what was on it before.

**On the SD card**, for the 89sabers V3.9-BT and other sabers whose software reads presets from the card. It keeps the software from the shop, and carries colors and simple looks.

**With typed commands**, for the older V2 or if you like to build it yourself:
1. In Advanced, open **Put it on my saber**, then **Build it yourself instead**, and download `config.h`.
2. Drop it into a ProffieOS source tree, point `ProffieOS.ino` at it, compile with `arduino-cli`.
3. Take `ProffieOS.ino.dfu` from the build folder (not the `.iap`, which won't boot), enter DFU mode, **back up the software that is on it**, flash with `dfu-util`.

This way has worked on both of our boards, an 89sabers V3.9 and a V3.9-BT. The [Flash Guide](docs/FLASH_GUIDE.md) has every step, warnings for sabers that shops wire their own way (89sabers, KR, Saberbay), and how to bring a dark saber back. What was tried on which saber is in the [compatibility matrix](docs/HARDWARE_COMPATIBILITY.md).

**Do I need DFU mode?** The one button switches your saber to it by itself. The two small buttons on the board are for a saber that doesn't answer: [the guide](https://kenkoller.github.io/KyberStation/docs/update-mode) shows them.

**Help us improve hardware coverage.** If you flash your saber and hit anything unexpected, please file a [hardware report](https://github.com/kenkoller/KyberStation/issues/new?template=hardware_report.md) with your saber vendor, board variant, OS, and what happened.

### Blade Topologies
- One blade, a staff, a crossguard, or a flat blade with the strip folded at the tip, each with the ways makers wire them
- A look of its own for each blade of a staff or crossguard, and for a crystal chamber
- Blades picked from a list of real ones, or by length, LEDs and tip. Part of a blade can stay dark
- None of these has been tried on a saber yet, except the single blade

### Sound System
- Sound font parser and Web Audio playback engine
- SmoothSwing simulation, with the formulas ProffieOS uses
- **Stackable audio filters**, LP/HP/BP, distortion, reverb, delay, tremolo, chorus, flanger, phaser, bitcrusher, pitch shift, compressor
- Dynamic filter parameters driven by swing speed, blade angle, twist, LFO, or noise
- Ready-made filter chains to start from

### My blades
- **Save** keeps the open blade in your browser, and saving again updates it
- **My blades** is the first shelf of the gallery: open one, delete one, or mark blades from the library with a heart
- Export all your blades as one file and import them again, in another browser too

### Font Library
- Directory picker scans your local sound font collection (Chromium browsers)
- Auto-detects format (Proffie, CFX, Generic), SmoothSwing pairs, completeness
- Load, pair with presets, and keep the folder for the next visit

### My sabers and their presets
- Create named saber profiles with multiple card configs ("Dueling Set", "Display Set")
- **Inline rename + private workbench notes + description** per profile, keep build journals or vendor notes attached to a saber without exposing them in the generated config
- **Click-to-rename card presets** in the queue, quick relabel without opening a modal
- One-click **Add to saber** at the bottom of the editor puts the open design on the list of presets for your saber
- Card Preset Composer, add from the gallery, your saved blades, or the open design
- Starter templates (OT Essentials, Prequel Collection, Dark Side Pack, Dueling Minimalist)
- Storage budget estimation per preset entry with real font sizes when library connected
- SD Card Writer, generate a ZIP with config.h and font directories, ready to extract

### Gallery

<img src="apps/web/public/marketing/color-cycle.gif" alt="A blade cycling through eight canonical saber colors" width="600" />

- **Ready-made blades** from canon, Legends and our own ideas, and from other worlds (LOTR, Marvel, DC, Zelda, mythology, anime, gaming, kids' cartoons, Power Rangers, mascots)
- **One page**: search and filters at the top, featured blades, and the whole library below. Pick a filter and it shows the matches
- **Try before you open it**: every blade has buttons to turn it on and off, and set off the effects it reacts to
- A list view for those who prefer it
- Surprise Me randomizer pulls from the full ignition + retraction + modulation catalogs

### Sharing
- Kyber Code, a link that holds the whole design (usually a few hundred characters)
- Single config, preset collection, and card template import/export
- Animated GIFs and a picture with a QR code. Still rough: turn on the Crystal panel under Experimental in the settings

### Accessibility
- Reduced motion auto-sync from OS `prefers-reduced-motion`
- Keyboard-only drag-and-drop alternative (Alt+Arrow keys)
- ARIA labels, focus traps, and color-only indicator text fallbacks (not tried with a real screen reader yet)
- Clickable things are at least 24 px, no text under 12 px

### Two editors, one design
- **Simple** opens first: pick a look, a color, an ignition and how it reacts, then put it on your saber
- **Advanced** has everything else, with a list of pages on the left and the main choices in a row under the blade
- Switch between them at any time. Undo, Save and Share are in both, on phones and tablets too
- **Use as hilt** on a phone: the screen is the blade, and it follows your swings (tried on an Android phone in Brave, not on an iPhone yet)

### Marketing Pages
- **`/`**, what the app does, the editor itself, and what each saber gets
- **`/changelog`**, auto-rendered from `CHANGELOG.md` with per-release anchors
- **`/faq`**, common questions and answers

### Looking closer
- Graphs, turned on under View: LED pixels, color channels, power draw, hue, saturation, effects, swing, transition, sound and storage
- Per-pixel debug overlay: hover for RGB/hex/HSL/mA/SW color name, click to pin info cards, range selection

### Fullscreen Preview
- Immersive blade preview with auto-hiding controls
- Horizontal and vertical blade orientations
- Full keyboard shortcut support for effect triggers

### Settings & Customization
- Three performance levels for slower computers
- Aurebesh mode: Off, Labels, Full (toggle all UI text to Star Wars script)
- Scene themes with material, corner, border, and ambient properties
- Global pause toggle freezes all animations app-wide
- Undo/redo with 50-entry history and human-readable labels

## Status

![The Advanced editor: the blade at the top, its color, style, ignition and retraction in a row below, and the list of styles](apps/web/public/guides/advanced/editor.webp)

The latest release is v0.26.0 (2026-12-26). The [CHANGELOG](CHANGELOG.md) has what is new
in it, along with the full history.

**What has run on a real saber:** KyberStation firmware configs on an 89sabers V3.9 and
an 89sabers V3.9-BT (one board of each, 11 presets, 2026-12-23), a deck of 30 designs on the
V3.9-BT, and runtime presets from the SD card on the V3.9-BT. The one button that puts a
design on the saber from the browser has worked on the V3.9-BT (2026-12-26, from Chrome on a
Mac), and so has light painting, with the words HELLO THERE. Three of the 13 blades on that
saber use phases, layers, reactions and live sliders.
Everything else is checked by compiling it or by automated tests, not on a saber. That
includes every other board, staffs, crossguards and flat blades, a crystal's own look,
most triggers, actions and signals, built ignitions, the newer ignitions and effect looks,
and Live code. The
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

Open [http://localhost:3000](http://localhost:3000) in your browser. On
the home page, click **Design a blade** to start, or **Set up my saber** to say which
saber you have first.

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
│   ├── styles/                 # Style implementations
│   ├── effects/                # Effect types
│   ├── ignition/               # Ignitions and retractions
│   ├── modulation/             # Modulation routing (modulators, bindings, sampler)
│   ├── templateEval/           # Bridge to the ProffieOS template interpreter
│   └── motion/                 # Motion simulation
├── packages/template-eval/     # ProffieOS C++ template parser + per-LED interpreter
├── packages/codegen/           # AST-based ProffieOS C++ generator, runtime presets.ini + Xenopixel emitters
├── packages/presets/           # Character preset library, all eras
├── packages/sound/             # Sound font parser, player, filter chain
├── packages/boards/            # Board data (Xenopixel tables; the profiles are not shown in the app)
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
| Storage | IndexedDB (Dexie.js) for your presets and fonts, localStorage for sabers and settings |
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
- **Hardware reports** (which saber, which way, and what happened), [File a hardware report](https://github.com/kenkoller/KyberStation/issues/new?template=hardware_report.md)
- **Questions**, [Ask in an issue](https://github.com/kenkoller/KyberStation/issues/new)

The [Contributing Guide](docs/CONTRIBUTING.md) documents the repo structure and
how new styles, effects, boards, and presets are added, useful reference even
if you can't submit a PR yet. This project follows a [Code of Conduct](CODE_OF_CONDUCT.md).

## License

**KyberStation** itself is [MIT](LICENSE)-licensed.

### Upstream acknowledgements

- **ProffieOS** (the firmware this tool targets) is licensed under
  [GNU GPL-3.0](LICENSES/ProffieOS-GPL-3.0.txt). This repository
  does not contain ProffieOS; it emits C++ configs intended to be compiled
  *into* ProffieOS. The site can do that itself: the browser then downloads
  ProffieOS's sources and a compiler, listed with their licenses on
  [the licenses page](https://kenkoller.github.io/KyberStation/licenses). When a user compiles a generated config and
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
- **[Fett263](https://fett263.com/)**, the Style Library, edit-mode conventions, dual-mode ignition pattern, and prop file work that KyberStation's codegen targets. Much of what KyberStation generates builds on things Fett263 figured out.
- **The [Crucible](https://crucible.hubbe.net/) and Proffieboard communities**, the Q&A archive, the troubleshooting threads, the patient answers to beginner questions. Real reference material.
- **The saber vendors** (89sabers, KR Sabers, Saberbay, Vader's Vault, and others), for shipping the hardware that makes this hobby possible.
- **The font makers** (Kyberphonic, Greyscale, and the many ProffieOS-format font authors), the audio half of every saber.

KyberStation is a hobby project. It exists because of the work above.
