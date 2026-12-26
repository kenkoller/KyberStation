# KYBERSTATION — Project Context

## Overview

KyberStation is a standalone desktop + web application for designing, previewing, and exporting custom lightsaber blade styles. Primary support is Proffieboard V2/V3 running ProffieOS 7.x with full Xenopixel V3 configuration mode as of v0.21.0. It is a visual style editor, real-time blade simulator, sound font manager, and multi-board config generator — think "DAW for lightsabers."

The app targets the Neopixel lightsaber hobbyist community (cosplay, reenactment, collecting, dueling) and aims to surpass every existing tool (Fett263 Style Library web UI, Fredrik's Style Editor, manual config editing) by combining them into a single cohesive experience with features nobody has built yet.

## Release Posture

- **Launched 2026-05-01.** v1.0 shipped as a static GitHub Pages deployment. Launch summary in `docs/LAUNCH_PLAN.md`.
- **Tone is humble.** First public programming project, first GitHub project. Acknowledge hobby status, invite feedback, don't overclaim.
- **Contribution policy:** Issues/feedback open, outside PRs not yet accepted. Revisit at 30 days post-launch.
- **Post-launch backlog:** `docs/POST_LAUNCH_BACKLOG.md` is the single source of truth for remaining work.

## Tech Stack

- **Framework**: Next.js 14+ (App Router)
- **Language**: TypeScript (strict mode)
- **UI**: React 18+, Tailwind CSS, Radix UI primitives
- **State**: Zustand (global store) + React state for local UI
- **Canvas/Rendering**: HTML5 Canvas 2D for blade visualizer, Three.js for optional 3D hilt preview
- **Code Generation**: Custom AST-based ProffieOS style code emitter + Xenopixel INI config emitter
- **Sound**: Web Audio API for font preview playback
- **Storage**: IndexedDB (via Dexie.js) for local project persistence
- **Desktop**: Electron wrapper (future phase) for USB serial communication with Proffieboard
- **Package Manager**: pnpm
- **Testing**: Vitest + React Testing Library
- **CI**: GitHub Actions

## Repository Structure

Condensed and generated from the real tree on 2026-09-24. Use `ls` / Glob for file-level detail — per-file listings in this doc went stale fast.

```
kyberstation/
├── .github/workflows/        # ci, deploy (GitHub Pages), release, firmware-build, codeql, stale
├── apps/web/                 # Next.js 14 app (App Router, static export) — the only app today
│   ├── app/                  # Routes: / (landing), editor, gallery, docs, features,
│   │                         #   faq, changelog, community, showcase, s/ + m/ (share links)
│   ├── components/
│   │   ├── editor/           # ~70 panels (BladeCanvas, CardWriter, CodeOutput, …) + subdirs:
│   │   │                     #   audio, blade-style, blade3d, color, combat-effects,
│   │   │                     #   ignition-retraction, layerstack, my-saber, output, quick,
│   │   │                     #   routing, template-tree, xenopixel
│   │   ├── layout/           # AppShell, WorkbenchLayout, Toolbar, StatusBar, …
│   │   └── gallery/ hilt/ hud/ landing/ marketing/ onboarding/ shared/
│   ├── hooks/                # useBladeEngine, useHardwarePreview, useAnimationFrame, … (~36)
│   ├── stores/               # ~27 Zustand stores (bladeStore, uiStore, layoutStore, historyStore, …)
│   ├── lib/                  # zipExporter, deliverability, bladeConfigIO, configUrl, fontDB,
│   │                         #   webusb/, sharePack/, crystal/, import/, …
│   └── tests/                # Vitest + React Testing Library suites
├── packages/
│   ├── engine/               # Headless simulation: BladeEngine, LEDArray, styles/ (57),
│   │                         #   effects/ (22), ignition/ (45 ignition + 36 retraction),
│   │                         #   modulation/, motion/, templateEval/ (bridge), oled/, storage/
│   ├── template-eval/        # ProffieOS C++ template parser + per-LED interpreter (Hardware Preview)
│   ├── codegen/              # ASTBuilder → CodeEmitter → ConfigBuilder (config.h), Validator,
│   │                         #   emitters/ (runtime presets.ini, Xenopixel, CFX, GH),
│   │                         #   routes.ts (live routing), refinements.ts (sliders), phases.ts,
│   │                         #   pace.ts, effectLooks.ts, liveCode/ (checker), flashCost.ts,
│   │                         #   parser/ (import existing ProffieOS code)
│   ├── presets/              # 548 gallery presets (characters/ incl. originals.ts, airWords.ts, recipes/, templates/)
│   ├── sound/                # FontParser, FontPlayer, SmoothSwingEngine, filters/
│   ├── boards/               # 16 board profiles + compatibility scoring
│   └── hardware-profiles/    # Vendor chassis profiles (89sabers, Sabertrio, …) + codegen adapter
├── services/builder/         # Turns a config.h into software for the saber (Node + arduino-cli), for "Put it on my saber"
├── scripts/                  # Local build/serve runners; hardware-test/ bench + recovery scripts
├── docs/                     # FLASH_GUIDE, HARDWARE_COMPATIBILITY, POST_LAUNCH_BACKLOG,
│                             #   DEVELOPMENT_PLAN_2026-12, user-guide/, research/, archive/
├── turbo.json · pnpm-workspace.yaml · tsconfig.base.json · package.json
├── README.md · CHANGELOG.md · LICENSE (MIT)
└── CLAUDE.md                 # This file
```

There is no Electron app yet; `apps/electron` was a scaffold plan (see memory: Electron companion deferred).

## Architecture Principles

1. **Monorepo via Turborepo + pnpm workspaces** — Engine, codegen, presets, and sound packages are decoupled from the UI. The engine runs identically in browser, tests, and (future) Electron.

2. **Engine-first** — `packages/engine` is the source of truth for all blade behavior. The React UI is a thin rendering layer over the engine's LED array output. The engine has zero DOM dependencies and can run headless.

3. **AST-based code generation** — We don't string-concatenate ProffieOS code. `packages/codegen` builds an AST of ProffieOS style templates, validates it, and emits formatted C++ code. This ensures correct nesting, matching angle brackets, and valid template arguments.

4. **Plugin-style extensibility** — New styles, effects, and ignition types are classes implementing well-defined interfaces (BaseStyle, BaseEffect, BaseIgnition). Adding a new style is: create class, register in index, add UI entry.

5. **Local-first** — All project data stays in the browser (IndexedDB; saber profiles, the preset list and the open design in localStorage). No server required for core functionality. Future community gallery is additive.

## Key Interfaces

```typescript
// packages/engine/src/types.ts

interface BladeStyle {
  id: string;
  name: string;
  description: string;
  getColor(position: number, time: number, context: StyleContext): RGB;
}

interface BladeEffect {
  id: string;
  type: EffectType;
  apply(color: RGB, position: number, context: EffectContext): RGB;
  isActive(): boolean;
  trigger(params: EffectParams): void;
}

interface IgnitionAnimation {
  id: string;
  getMask(position: number, progress: number): number; // 0-1
}

interface StyleContext {
  time: number;
  swingSpeed: number;    // 0-1 normalized
  bladeAngle: number;    // -1 to 1
  twistAngle: number;    // -1 to 1
  soundLevel: number;    // 0-1 normalized
  batteryLevel: number;  // 0-1
  config: BladeConfig;
}

interface RGB {
  r: number; // 0-255
  g: number;
  b: number;
}

interface BladeConfig {
  baseColor: RGB;
  clashColor: RGB;
  lockupColor: RGB;
  blastColor: RGB;
  style: string;
  ignition: string;
  retraction: string;
  ignitionMs: number;
  retractionMs: number;
  shimmer: number;       // 0-1
  ledCount: number;      // typically 144
  [key: string]: unknown; // style-specific params (was `any`; narrowed)
}
```

## ProffieOS Compatibility Target

- ProffieOS 7.x (7.12 verified against source; upstream is at 8.x, not yet evaluated)
- Proffieboard V2.2 and V3.9
- Fett263 prop file (saber_fett263_buttons.h)
- Generated code must compile without modification in Arduino IDE with Proffieboard board manager installed
- Support for: Layers<>, BlastL<>, SimpleClashL<>, LockupTrL<>, InOutTrL<>, all standard transitions, AudioFlicker, StyleFire, Pulsing, Stripes, Mix<>, Gradient<>, Rainbow, RotateColorsX<>, responsive functions

## Development Environment

### Source of Truth

- **Local machine** is the development environment (Mac or PC)
- **GitHub** (`kenkoller/KyberStation`) is the canonical remote — all work is pushed here
- **NAS** (`/Volumes/ZDC/` aka Z: drive on Windows) is an optional mirror clone for backup only — never develop directly on the NAS
- There should only be ONE active working copy per machine, cloned from GitHub

### Multi-Machine Workflow (Mac + PC)

Both machines clone from GitHub independently. Standard push/pull to stay in sync:

```bash
# On any machine — always pull before starting work
git pull

# After finishing work — commit and push
git add <files>
git commit -m "feat: description"
git push
```

### PC Setup (Windows)

Prerequisites:
- Git for Windows
- Node.js 20+ (24.x recommended)
- pnpm (`corepack enable && corepack prepare pnpm@latest --activate`)
- Windows Terminal + PowerShell or Git Bash

```bash
git clone https://github.com/kenkoller/KyberStation.git
cd KyberStation
pnpm install
pnpm dev
```

Windows launch scripts (`KyberStation.bat`, `KyberStation.ps1`) are provided in the project root.

### Mac Setup

Prerequisites:
- Node.js 20+ (24.x recommended)
- pnpm 9+ (10.x recommended)

```bash
git clone https://github.com/kenkoller/KyberStation.git
cd KyberStation
pnpm install
pnpm dev
```

### Cross-Platform Notes

- `.gitattributes` enforces LF line endings on all source files across Mac and Windows
- `.bat` and `.ps1` files are kept as CRLF for Windows compatibility
- Do NOT develop on the NAS directly — SMB causes issues with file watching, symlinks, and pnpm performance
- If a NAS backup is desired, clone the repo there and `git pull` periodically:
  ```bash
  git clone https://github.com/kenkoller/KyberStation.git /Volumes/ZDC/Development/KyberStation
  ```

## Development Commands

```bash
pnpm install                    # Install all dependencies
pnpm dev                        # Start Next.js dev server
pnpm build                      # Build all packages + app
pnpm test                       # Run all tests
pnpm test:engine                # Engine tests only
pnpm test:codegen               # Codegen tests only
pnpm lint                       # placeholder — ESLint not configured yet (plan Phase 2)
pnpm typecheck                  # TypeScript strict check
```

## Conventions

- All files TypeScript, strict mode, no `any` except in types.ts escape hatches
- Components: PascalCase files, named exports, co-located tests
- Engine code: No DOM, no React, pure TypeScript classes
- Commits: Conventional Commits (feat:, fix:, refactor:, docs:, test:)
- PRs: Must pass CI, must have tests for new engine/codegen code
- Branch naming: `feat/description`, `fix/description`, `refactor/description`

---

## Collaboration defaults (2026-04-23)

Standing authorizations for Claude Code sessions working in this repo.
These override the default "confirm before acting" posture for the
scope listed. If a memory note or explicit user instruction in the
current conversation conflicts with these, the more restrictive rule
wins.

### Pre-authorized actions (no confirmation needed)

- **Local commits on feature branches.** Any commit onto the current
  feature branch with a descriptive conventional-commits message +
  `Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>`
  trailer. Stage specific files, not `git add -A` / `git add .`.
- **Push feature branches.** Any branch that is NOT `main`. The
  client-side `.githooks/pre-push` hook + server-side branch
  protection both guard `main` independently.
- **Open PRs via `gh pr create`.** With a descriptive title (short,
  ≤70 chars) and a body that summarizes scope + includes test/typecheck
  results + a test plan. Follow `.github/PULL_REQUEST_TEMPLATE.md` if present.
- **Merge PRs via `gh pr merge --merge --delete-branch`.** Merge-commit
  strategy preserves history (preferred for multi-commit feature
  branches). Use `--squash` only when the PR body explicitly says to.
- **Enable auto-merge via `gh pr merge --auto --merge`** if the repo
  supports it (currently disabled on kenkoller/KyberStation — fall
  back to polling `gh pr checks` until green, then merge).
- **Prune verified-merged branches.** Local + origin. Verify safety
  with `git branch --merged main` (for fully-merged) or
  `git cherry origin/main <branch>` (no `+` lines = content on main).
  Branches with worktrees are never deletable even if they show as
  merged.

### Never, under any circumstances

- **Never force-push** to any branch. No `--force`, no `--force-with-lease`
  without a direct user request spelling out why.
- **Never disable branch protection rules**, even temporarily.
- **Never skip git hooks** — no `--no-verify` on commit or push,
  no `-c commit.gpgsign=false`.
- **Never modify git config** or global settings.
- **Never delete a branch that has a worktree**, even if it shows as
  merged. `git worktree list` is the authoritative check.
- **Never delete a branch with an open PR** on origin.
- **Never commit files that likely contain secrets** (`.env`,
  credential files, etc.) — warn the user explicitly if they appear
  in the candidate stage set.

### Always confirm first

- Opening a PR whose diff **removes a feature, bumps a major dep, or
  touches `package.json` / `pnpm-lock.yaml`** in a way that could break
  installs.
- Deleting any **stash** — they often hold WIP the user hasn't moved
  elsewhere. Check `git stash list` before any branch op that could
  affect stashed state.
- Deleting a branch with **unique-hash commits** that appear to be
  cherry-picked into main (`git cherry origin/main <branch>` shows
  `-` lines only). Content is on main; hashes are not.
- Any PR merge that **targets `main` outside CI hours** or that
  involves a release tag.

### Test gates before any `git push`

- `pnpm typecheck` — must be clean across all workspace packages.
- `pnpm test` — must pass across all workspace packages.
- If either fails: report the failure with file:line references and
  do NOT push. Never push a red tree to unblock a workflow.

### Branch-naming expectations

- Features: `feat/<short-description>`
- Fixes: `fix/<short-description>`
- Refactors: `refactor/<short-description>`
- Docs-only: `docs/<short-description>`
- Merge-transport (landing a long-running branch on main when direct
  push is blocked): `feat/merge-<source-branch-name>`

### Cross-session coordination

When multiple Claude sessions are running in parallel against this
repo (modulation + UI + preset work in separate worktrees, etc.):

1. **Before any git operation**, run `git fetch origin --prune` and
   `git worktree list` to see current state.
2. **If another worktree is on the branch you'd edit**, pause and
   surface the collision to the user rather than racing.
3. **When merging into main**, announce in the PR body which sibling
   branches/worktrees are active so they can rebase cleanly after.
4. **When parking WIP** for another session, push the branch to
   origin so work is recoverable even if the local worktree is
   clobbered.

---

## Current State (2026-12-26, release 0.26.0)

**What is open: [`docs/POST_LAUNCH_BACKLOG.md`](docs/POST_LAUNCH_BACKLOG.md), "Open now".** What we learned the hard way: [`docs/archive/SESSION_LEARNINGS_2026-12-24.md`](docs/archive/SESSION_LEARNINGS_2026-12-24.md). Release 0.25 answers Ken's notes: [`docs/RELEASE_PLAN_0.25.md`](docs/RELEASE_PLAN_0.25.md) says what is built. Tags `v0.25.0` and `v0.26.0` are not made (pushing one publishes a GitHub release; Ken chose none). Plans: [`docs/RELEASE_PLAN.md`](docs/RELEASE_PLAN.md) (its Status line says what is done) and [`docs/DEVELOPMENT_PLAN_2026-12.md`](docs/DEVELOPMENT_PLAN_2026-12.md). Treat this section as a snapshot and re-verify against the code before relying on it.

**Releases** (detail in CHANGELOG.md). **v0.26.0** "Straight to Your Saber" (2026-12-26): the one button, software built in the browser, light painting, spoken names, the review of every screen. **v0.25.0** "Your Own Saber" (2026-12-24): saved sabers with blade, battery and hilt, a look per blade, the hilt builder, 26 ignitions and retractions, Play all, Advanced at full width. **v0.24.0** (2026-12-24, merged in #379): the September and December sprints, Layers, Reactions, Routing, Phases, ignition builder, looks, Live code, costs, the clearer app. Most of its new functions have not been tried on a saber yet.

**How the pieces fit now:**
- **ProffieOS source is the reference, not our interpreter.** Codegen and template-eval once shared the same misreadings, so previews and tests agreed while the saber didn't. Check a template against ProffieOS, then run `scripts/compile-check/run.sh` (real ARM toolchain, ProffieOS 7.12; also a CI job). With a local clone: `PROFFIEOS_SRC=<repo> WORK_DIR=<dir> JOBS=2`.
- **Two editors, one design:** `editorLevelStore` picks Simple (`components/simple/`, the default for new visitors) or Advanced (`WorkbenchLayout` / `CompactShell`). `AppShell` mounts one of them, so one engine runs. Simple may only offer what reaches the exported code; `tests/simpleEditor.test.tsx` checks its looks, ignitions, speeds and swing reactions.
- **Words on screen:** plain ones, no em dashes, no names from our code. `apps/web/tests/uiCopy.test.ts` checks. Lists use `components/shared/OptionList.tsx` (one Tab stop, arrow keys). Guide pictures and the home page's come from `scripts/guide-pictures.mjs`; retake them when a screen changes (`OUT=<dir>` to look first).
- **Board and chassis** can contradict each other (a V2 saber with a V3 chassis); `lib/boardMatch.ts` decides, and config.h is held back until it is settled.
- **Readability floor:** no text under 12 px (`text-ui-xs` is the smallest size), 4.5:1 contrast (`lib/readableOn.ts` lifts every theme's grays), clickable things at least 24 px. Labels use Inter; `font-mono` is for numbers and code. Status bars report only what needs attention.
- **Render mode** is decided in `apps/web/lib/engineRenderMode.ts`. Hardware Preview (template-eval running the generated code) is on by default; the switch is Settings, Behavior, Preview (it was "As on saber"). The older ignitions and retractions are drawn from the engine's masks at an even pace; the newer, built and paced ones run as code (`runsAsCode`). Desktop runs one `BladeEngine` (`WorkbenchLayout`); `CompactShell` owns it on tablet and mobile.
- **Blade drawing:** `apps/web/lib/blade/light.ts` is the only light model (looks `eye` and `camera`; camera is the default), used by BladeCanvas, MiniSaber, share cards and GIFs; `blade3d/BladeMaterial.ts` repeats its steps in a shader. It may change how light glows, never which LEDs are lit or their color.
- **LED numbers are light, a screen's numbers are not.** Whatever shows a design's color converts it with `lib/ledColor.ts` (`onScreen`, `toCss`, `toHex`), and whatever is picked on screen goes back through `forLeds` / `fromHex`. Designs, presets and exports hold LED numbers. Sources: `docs/research/COLOR_ON_THE_BLADE.md`. Small blades outside the editor are drawn half as wide again on purpose.
- **Graphics quality** is one table, `GRAPHICS` in `stores/accessibilityStore.ts` (pictures a second, sharpness, glow). It never touches a design.
- **Theme colors in classes:** `accent-dim`, `accent-border`, `border-subtle` and `border-light` are see-through already; `/NN` after them makes no CSS. `tests/colorClasses.test.ts` checks.
- **Preview vs. ProffieOS:** `scripts/preview-check/run.sh [filter]` renders styles with ProffieOS's own classes and lists the differences. Run it after touching template-eval or codegen; sparks and flames differ by chance. It and compile-check read `dist`, so build the packages first.
- **Motion styles** (`packages/codegen/src/motionStyles.ts` + `FrameStyle` in the engine) must react the same in both; `interactiveStyles.test.ts` plays the same motion to each. The 13 blades from Duality to Light Painter were approved on a saber first; keep their numbers. A clash carries a strength in g (`EffectParams.strength`, random when left out). `getColor` gets time in **ms**.
- **Exports carry their design** in a `/* KyberStation design … */` comment (`designComment.ts`); `lib/import/savedDesign.ts` restores it unless the code was edited.
- **Setting up a saber:** `lib/saberPaths.ts` holds the list of sabers and `setUpSaber`, used by the wizard, Simple, the picker and "+ New Saber". The wizard starts each blade from `DEFAULT_CONFIG` and keeps only the saber's own settings.
- **Advanced's frame:** one row on top (name, Save, Undo, Redo, History, Share, Sound, Find, Help, the gear with `MoreMenu`, Put it on my saber), the blade's toolbar (`TurnOnButton`, Pause, Play all from `lib/playAll.ts`, Bigger, View), the blade, slim unless Bigger is on, `BladeBar` (which blade is edited), one row with `PageBar` (the page's name and guide) and `DesignStrip` (color, style, ignition, retraction, fine tuning), then the page at full width. **One way to each page:** a name in the strip opens its page, the arrow beside it a small window; `lib/rowPages.ts` lists those pages and `Sidebar withRow` leaves them out. A phone has no strip, so its menu lists all. On tablets and phones `MoreMenu compact` also holds redo, history, share, sound, pause, speed and help. A list is one Tab stop (`hooks/useOneStop.ts`). LEDs, graphs and states are off until ticked under View (`uiStore`). On phones and narrow tablets `MainContentABLayout` shows the list or the settings, never both (`data-showing`); a list button that opens the settings carries `data-opens-settings`. Quick controls are gone; the sliders for every style are on the Fine tuning page. On phones the strip's sliders are under Quick. Only dragging swings a blade, in 2D and 3D (`useSwingByDrag`).
- **Names on screen:** the sidebar groups are Design, Reactivity and Your saber (`Sidebar.tsx`). Add to saber was Queue, Put it on my saber was Export and Output (one button, `PutOnSaberButton`, opened through `stores/saberPageStore.ts`; "Which saber do you have?" is `components/shared/WhichSaber.tsx` in both editors), Buttons & Gestures was Gesture Controls, My blades was Yours, My sabers was Saber Profiles, Live sliders was Routing (one of them is "a live slider", never a route), Try it by hand was Motion Simulation, Turn on or Turn off was Ignite, Set up my saber was Saber Setup. The one button to press next is `bg-accent text-bg-deep font-semibold`; others have an outline. Code ids keep the old names.
- **Second color:** `lib/secondColor.ts` lists the styles that have one, its field (`gradientEnd` or `edgeColor`) and its default. `tests/secondColor.test.tsx` finds styles missing from it.
- **Opening another look** goes through `lib/onThisSaber.ts`, which keeps the saber's LED count, strip and button layout.
- **The saber and the design are two things.** A saved saber (`saberProfileStore`) holds its blade, other blades and their wiring, crystal chamber, battery, hilt and tube; `lib/saberSetup.ts` reads it, `packages/hardware-profiles/src/layout.ts` knows shapes, pins and wiring, `lib/bladeCatalogue.ts` and `lib/batteryTypes.ts` what is on the market (sources in `docs/research/BLADES_ON_THE_MARKET.md`). A design holds how it uses them: `crystal`, `litPart` (part of the blade, `codegen/litPart.ts`). `lib/fitsYourSaber.ts` compares the two.
- **Several blades:** `config.ledCount` counts the main blade only. The rest is in the topology (`saberTopology`), and `engine.bladeLeds(i)` gives each blade's LEDs from hilt to tip; `engine.crystalColor` the crystal. Never read `getPixels()` as one blade. A staff's blades flicker differently, as on the saber. `engine.backEdge` is the second edge of a folded strip.
- **A look per blade** (`codegen/bladeLooks.ts`, `lib/blades.ts`): `config.otherBlades.own` holds the looks, and the design's own fields are always those of the blade being edited. Whatever saves, shares or exports must go through `wholeDesign()` / `theWholeDesign()`, which put the main blade back.
- **Flat blades:** outlines and covers in `lib/blade/flatBlade.ts` are pictures only; `bladeBody(saber)` gives every drawer its size, tip and flat shape.
- **One scale, in inches:** `lib/blade/saberLayout.ts` places blades, `saberPicture.ts` adds the hilt. BladeCanvas, the LED strip, the graphs, Simple, 3D (`INCH_3D`) and share cards (`cardSaber.ts`) all start there.
- **The phone as hilt** (`components/hilt/HiltMode.tsx`): Ken chose the whole blade with its tip, drawn thicker than it is, and only the top of the hilt. `lib/blade/phoneSaber.ts` holds the sizes: length and width have scales of their own there, nowhere else. The blade always leaves the phone at its top end (`topOfPhone`), also when the page is turned.
- **Hilts** (`lib/hilts`) are drawn from parts, 24 units to the inch; `blade3d/HiltGeometry3D.ts` turns the same sections into solids. A new cut or fitting goes into both, with shared numbers in `lib/hilts/forms.ts`; `scripts/hilt-sheet.mjs` draws them all. The usual hilt (`USUAL_SABER.hilt`, Meridian) is never saved with a saber. Own hilts are in `ownHiltStore`. `HiltRenderer` marks up a standalone SVG, because share cards load it as a picture.
- **Power:** `useSaberPower` for estimates, `lib/livePower.ts` for what is drawn right now. Both count every strip, blade and the crystal. Both count full brightness, because that slider is only for the preview. What to say about it comes from `components/editor/hardware/powerVerdict.ts`, on the Hardware page and in the status bar.
- **Presets written in code** keep it in `config.importedRawCode` with `importedSource: 'KyberStation'`; the normal controls don't change them.
- **The site's menu** is one list, `components/marketing/siteLinks.ts` (Gallery, Editor, Guides, My blades), used by the header, the footer and the bottom bar on phones. `/features` and `/showcase` only send people on (`MovedPage`). Links to the home page use `components/shared/HomeLink.tsx`, because `Link` asks GitHub Pages for a file it doesn't have.
- **Examples** on Reactions, Layers, Phases and Live sliders are in `lib/examples/` (what it is, one sentence, and the moves that show it); `ExampleCards` plays them on a small blade that runs the code a saber would get. A new ready-made reaction or live slider needs its words there.
- **Settings** is one window, `SettingsModal`, in Advanced on every size of screen.
- **Guides:** `/docs` holds four guides (`app/docs/{first-blade,on-your-saber,how-to,advanced}`, frame in `components/guides/`) and a reference (`components/docs/referenceData.ts`) that reads styles, effects and shortcuts from the code. `tests/docsPage.test.tsx` checks its claims about what reaches the saber; when a control starts or stops working, update both.
- **Advanced sliders** are ProffieOS layers added to any style in `packages/codegen/src/refinements.ts`; the preview follows because it runs that code. At rest they add no code. `scripts/tuning-cases.mjs` feeds both hardware checks.
- **Layers and Reactions** (`config.layers`, `config.reactions`) are exported by `packages/codegen/src/composition.ts`, which also holds the lists of triggers and actions the UI shows. Pages in `components/editor/composition/`. Checks: `scripts/composition-cases.mjs`. ProffieOS's `Mult` takes exactly two arguments, and `EffectPosition<EFFECT_X>`, `TimeSinceEffect<EFFECT_X>` and `WavLen<EFFECT_X>` are unsafe (they compare with unset memory); use `Trigger<>` or the empty form inside a `TransitionEffectL`.
- **Prop file:** `config.propFileId` picks one of six 7.12 props (default: the chassis profile's) for config.h; defines per prop are in `packages/codegen/src/propDefines.ts`. Next steps for Advanced: [`docs/ADVANCED_PLAN.md`](docs/ADVANCED_PLAN.md).
- **Routing** (`packages/codegen/src/routes.ts`) puts a live ProffieOS function where a slider's number would be. That file holds the only lists of sources and sliders, with the reason when one can't be live; the UI, docs and tests read them. Checks: `scripts/route-cases.mjs`.
- **Light painting**, words and pictures in the air (called Light Painting on screen; the older style `lightPainter` is Rainbow Rings there; style `inTheAir`, layer kind `air`, folder `packages/codegen/src/air/`): `config.air` holds a text or a picture. `saberCode.ts` is C++ of our own (`AirPicture`, `InTheAirL`, `InTheAirF`, `AcrossTheAirF`), written once into any config.h that uses it, between two marker lines, with each picture named once (`airBlock`); whatever reads pasted code takes it out first with `withoutAirBlock`. The angle rule is in that file and again in `packages/template-eval/src/templates/air.ts`; `scripts/air-check/run.sh` runs both on the same swings and must find no difference. A word starts where the blade leans to the swinger's right and ends on the left, upright for a camera in front; dark while it is held still (`BladeState.swingAngle` undefined). `air.starts` (left out: `blast`) says what a swing needs: a blast opens it for one whole swing (`KyberAirOnce` on the saber, `Once` in template-eval), and `waitsInTheDark(config)` is then true, which leaves the clash, stab and blast flashes out of the code because they would be in the photo. The photo is `apps/web/lib/air/photo.ts`. The old id `imageScroll` still works everywhere and `updateAir` turns such designs into this one. Hello There worked on the gray board on 2026-12-26 (Ken's swing); pictures, the other words, and Mirror not tried.
- **Phases** (`phases.ts`): `config.phases` holds several looks, and the design's own fields are always those of the phase being edited. Go through `goToPhase`, never write `phases[i].look` directly.
- **Ignitions:** `signatureTransitions.ts` (named ones), `ignitionBuilder.ts` (the user's own steps), `pace.ts` (how it gets going), `soundMatch.ts` (as long as the font's sound, through `WavLen`). **Effect looks** are in `effectLooks.ts`.
- **Holding times:** ProffieOS's `HoldPeakF` starts its hold only at a new highest value. For "0 until, then full" causes use `timers.ts` (`quietFor`, `holdThenFade`).
- **Live code** (`packages/codegen/src/liveCode/`, page in `components/editor/live-code/`) stores its text in `config.importedRawCode`, which then drives the blade and every export. `signatures.ts` is generated from ProffieOS by `scripts/live-code/signatures.mjs`. The checker must have nothing to say about code we generate.
- **Installing from the browser** (`lib/webusb/`): worked on one V3.9 on 2026-04-20; the later "problem finishing" was a `.iap`. Rebuilt 2026-12-24 (backup first, switch to update mode by serial, dfu-util's way of leaving); the one button uses the same code and worked on the gray board on 2026-12-25. Say exactly that. The buttons: hold BOOT, press RESET once, let go of BOOT last (`docs/research/DFU_MODE.md`).
- **What it costs** (`flashCost.ts`) estimates firmware space from measured ARM builds. After adding templates, add builds to `scripts/flash-cost/builds.mjs`, measure those, and run `fit.mjs`.
- **Random mixes of all features:** `scripts/mixed-cases.mjs` feeds both hardware checks (`mixed`). It finds what single-feature cases miss; add new features to it.
- **One button to the saber:** `stores/installStore.ts` does it all (names on the card, build, update mode, copy of the old software, write, ask the saber), `components/install/PutOnSaber.tsx` shows it in both editors. `lib/install/saberTalk.ts` asks the saber over serial; `dir` is missing on 89sabers software, so what was seen on the card is kept in `SaberProfile.onItsCard`. It appears only for a board we can build for (`useBuilder(softwareBoard(…))`). The guide "Put it on your saber" describes it, and says what was tried. `tests/install/pretendSaber.ts` is a saber for tests. Worked on the gray board on 2026-12-26 (19 presets built by the browser, twice, about 47 s, from Chrome on the Mac; old software put back on 2026-12-25), no other saber tried. Software with `cdc_msc` shows the card as a drive about a minute after plugging in; the app has it ejected first (`askCardInUse`). Software built by the app since 2026-12-26 holds a few commands of our own (`packages/codegen/src/cable.ts`, added by `withCable` to the built file only, not to the config.h people download): it keeps the card to itself, `kyber_drive on` lends it to the computer ("Open its card on this computer"), and `kyber_put` / `kyber_sum` take files over the cable, which `lib/install/cable.ts` uses for the spoken names. `scripts/cable-check/run.sh` runs them with the board's real card and USB code against a card image on the Mac. **The saber asks for each part of a file (`kyber_put next <bytes>`, at most 1024) and never gets more:** the board's USB code holds 256 bytes and hangs the saber when unread bytes meet new ones. **Update mode** is reached by opening the port at 1200 baud with DTR off (`giveSignal` in `lib/webusb/updateMode.ts`), which works on a hung saber too; `RebootDFU` is the fallback, because the browser can throw it away when the port closes. The page asks for the bootloader only when the saber has left the USB list. The board sometimes keeps the end of an answer until it has more to say, so `openTalk` sends a word after a second (`NUDGE`). One tab at a time, by a Web Lock. The connection is closed only after the saber was silent for a moment (`SILENCE`), because closing it earlier seems to hang the saber. A script that talks to the saber while a tab of the app does too makes both lose lines. Don't edit the app's files while someone is installing from the development server: the page reloads.
- **The browser builds the software** (`lib/install/browser/`): `worker.ts` runs clang and lld as WebAssembly through our own shell (`wasi.ts`), `make.ts` tries `-O2`, then `-Os` and `-Oz` only when it doesn't fit, and hands over nothing that fails `whatIsWrong` (start-up block, table of routines, size). `pack.ts` fetches `public/compiler/` (70 MB, 24 MB squeezed, not in git) and keeps it in the browser. **A site without that folder shows no button.** `deploy.yml` fetches it with `scripts/browser-builder/fetch-pack.mjs` from a release of kyberstation-compiler and checks every byte against `live-pack.json`; the release `proffieos-7.12-1` has them since 2026-12-26. Never delete it: publishing needs it every time. `/licenses` names what we pass on. Make it with `scripts/browser-builder/make-pack.mjs` (a compiler is in `backups/browser-builder-2026-12-25/compiler` of the main checkout); `scripts/browser-builder/build.mjs` builds config.h files in Node with the same code, `LOOK=1` only looks for errors, `NOW=<time>` gives the same bytes every time. What clang needs changed in ProffieOS and the core is in `scripts/browser-builder/patches/`. Only V3 has a pack. A new pack is only good after it built the compile-check configs and one deck ran on a saber. `services/builder` (on a development server `http://127.0.0.1:4410`, `node services/builder/server.mjs`) is only asked for boards without a pack. Plans: `docs/OWN_COMPILER_PLAN.md`, `docs/BUILDER_IN_BROWSER_PLAN.md`; a server instead: `docs/BUILDER_ONLINE_PLAN.md`.
- **Spoken preset names** (`lib/namesForCard.ts`, `components/shared/SpokenNames.tsx`): a small folder with `font.wav`, first in the preset's font path, and only when it is known to be on the card. The one button sends them over the cable; a saber saved as a file takes them along (`lib/saberFile.ts`). A missing folder makes the saber say "font directory not found" at every preset.
- **Sounds are only the user's own.** `lib/audioEngineSingleton.ts` plays the files ProffieOS would pick (`packages/sound/src/soundNames.ts`); without a font it is silent. A sound picked for an effect (`fontExtrasStore`, bytes in IndexedDB) is written over every file the saber could play for it (`placesFor`, `lib/fontFolderFiles.ts`), after the Card Writer's backup.
- **Help mode:** every control has a `data-help` with an entry in `lib/help/topics.ts`; `tests/helpMode.test.tsx` finds the ones without.
- **Pointing at a style, ignition or retraction** explains it: the control carries `data-about` and the text is in `lib/about.ts`.
- **The list for the saber** is `lib/saberList.ts`, the only one; every page that shows or changes the list goes through it.
- **History:** `historyStore` holds up to 100 named steps; `nameNextStep` (`stores/pendingHistory.ts`) names the next one. Random blades come from `lib/surprise.ts`, which leaves out what a saber draws in a simpler way.
- **Share pictures and GIFs:** `components/shared/SharePicture.tsx`, words in `lib/sharePack/card/drawWords.ts`, codes in `lib/qrCode.ts` (a real code for the whole link, or none when it would be too fine to scan).
- **A saber's board** follows the saber (`lib/saberBoard.ts`). Change it with `pickBoard`, not `setBoardId`.
- **SD deck editing:** `apps/web/lib/runtimeDeck.ts` + `DeckEditor.tsx`.
- **config.h for a chassis** is built only by `apps/web/lib/chassisConfig.ts` (code panel and Card Writer). Each preset needs exactly `NUM_BLADES` styles; `padPresetStyles()` handles it.
- **Raw URLs** (`fetch`, workers, share links) go through `apps/web/lib/basePath.ts`, or they 404 under `/KyberStation`. Links to our own pages use `Link`. After `NEXT_PUBLIC_BASE_PATH=/KyberStation pnpm build` (stop the dev server first), `node scripts/check-site-links.mjs` follows every link of the built site.
- **Card writes** back up and verify first, and stop if the backup fails (`backupFilesBeforeWrite`). Runtime presets write `presets.ini` + an identical `presets.tmp`.
- **Delivery path per chassis:** `recommendedDelivery` / `customFirmware` in `packages/hardware-profiles`, read by the chassis picker, the Flash panel and the Card Writer.
- **Codegen gates:** golden `.cpp` fixtures are compared byte for byte; regenerate with `KYBERSTATION_WRITE_FIXTURES=1` when output changes on purpose. Templates whose arguments all have defaults need `Name<>` (`EMPTY_BRACKET_TEMPLATES`). `Sin<>` takes RPM. `TrConcat` needs a color between transitions.

**Hardware delivery status:**
- **Cause of every failed custom flash:** we wrote `ProffieOS.ino.iap`, which has no boot block, to `0x08000000`. Use the `.dfu` via `scripts/hardware-test/prepare-image.sh` / `safe-flash.sh`. **Confirmed on both bench boards 2026-12-23.** Older notes about a vendor lock, BFB2, or bank-by-bank flashing are wrong.
- **V3.9-BT** ("gray board", 89sabers, bench saber): custom firmware works (since 2026-12-23). Since the evening of 2026-12-25 it runs `backups/gray-13-2026-12-25` of the main checkout, 13 blades Ken picked, with a tap force of 1.5 G; Ken says all 13 work. Four had not been on a saber before (Gravitas, Kaleidoscope, Ember and Ice, the new Pursuit), nor had Thin Ice freezing from the hilt. `put-on.sh before` there brings back the 15 showpieces (`gray-show-2026-12-25`). The 99-design deck is `gray-all-2026-12-23`, whose `check-deck.py` plays every design over USB. The long test is `gray-0.25-2026-12-24` (46 presets). Its card also holds a 20-preset runtime deck for the factory firmware. The factory firmware accepts all eight runtime verbs (2026-05-17); seven were compared with the app's description in the hilt on 2026-12-23 and matched (`scripts/hardware-test/bench-logs/verb-bench-2026-12-23.md`; `scripts/preview-check/run.sh verb` does it against ProffieOS). Recovery: `scripts/hardware-test/restore-factory.sh`.
- **V3.9 non-BT** ("blackboard"): works. Runs KyberStation firmware as of 2026-12-23 (11 presets, all seven motion styles, tried with a blade). Its audio dropouts came from its SD card (3 of 24 light-ups; 0 of 24 with the gray board's card, same firmware). `proffie-serial.sh RebootDFU` enters DFU without buttons.
- **Stock Hubbe boards:** untested. The first `config.h` confirmed on a saber was the blackboard's.

**Tests:** 12,691 on 2026-12-26, all green (web 4,934 · codegen 4,884 · engine 1,545 · presets 488 · template-eval 295 · boards 278 · hardware-profiles 138 · sound 129). A full `pnpm test` under heavy machine load can time out; re-run inside the package with `npx vitest run --maxWorkers=4` before treating a failure as real. 548 presets, 57 blade styles, 30 themes. The engine has 22 effects; the app offers the 9 a saber can play.

**Open, in priority order** (full list: [`docs/POST_LAUNCH_BACKLOG.md`](docs/POST_LAUNCH_BACKLOG.md)): web stack upgrade (Next 14 is past end of life); ESLint (the `lint` scripts are placeholders).

---

## Session History

Detailed per-session state entries (2026-04-17 through 2026-05-10) were
removed from this file on 2026-05-12 during a structural cleanup pass.
The full history is preserved in git (see `git log --follow CLAUDE.md`).
Session archive docs live in `docs/archive/`.
