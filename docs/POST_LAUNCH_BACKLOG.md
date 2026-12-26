# KyberStation — Post-Launch Backlog

Single index of deferred work as of **2026-04-27 overnight** (post-overnight UI/UX sweep, pre-public-launch). The detail for each item lives in its linked source doc — edit the source for spec changes, edit this file when status / priority / target version changes.

**Update cadence:** review at the start of every multi-PR sprint. Move items to ✅ when they ship; promote items between target versions as priorities shift.

> **"Open now" checked against the code on 2026-12-23.** The older lists below were only spot-checked.
>
> **Last audited: 2026-12-22** — see [`DEVELOPMENT_PLAN_2026-12.md`](DEVELOPMENT_PLAN_2026-12.md), now the active plan. Everything below about V3.9-BT flashing predates the finding that we were writing an image without a boot block.
>
> **Previously audited: 2026-09-24** — whole-repo audit ([`research/AUDIT_2026-09-24_FABLE.md`](research/AUDIT_2026-09-24_FABLE.md)) after 129 idle days. **The active plan is [`DEVELOPMENT_PLAN_2026-09.md`](DEVELOPMENT_PLAN_2026-09.md); it supersedes the 2026-05-16 "Recommended next sequence" below.** Corrections from that audit: Wave 8 (button-routing sub-tab) shipped 2026-05-16/17 in #354–#356 and is marked ✅ below; V3.9-BT custom flash is now 11/11 failed (2026-05-19 session record recovered to `research/SESSION_2026-05-19_DEEP_DIVE_V39BT_FLASH.md`).
>
> **Previously audited: 2026-05-17** — 2026-05-17 V3.9-BT custom-firmware flash audit ([`docs/research/PROFFIE_V39BT_FLASH_FEASIBILITY.md`](research/PROFFIE_V39BT_FLASH_FEASIBILITY.md)) concluded that **custom-firmware flashing on the 89sabers V3.9-BT is not currently reliable** — 8 attempts across 2 bench sessions all failed. Runtime presets (`proffie_runtime` board mode, PR #325) is the only sanctioned preset-loading path for that chassis. Doc + UI claims updated across README, FLASH_GUIDE, BOARD_COMPATIBILITY_ROADMAP, HARDWARE_VALIDATION_TODO, WEBUSB_FLASH, PROFFIEOS_FLASHING_GUIDE, FlashPanel UI, LandingBetaNotice, CompatibilityPanel. Next-steps R&D plan at [`docs/research/V39BT_FLASH_NEXT_STEPS.md`](research/V39BT_FLASH_NEXT_STEPS.md). Helper scripts shipped: `scripts/hardware-test/restore-factory.sh`, `scripts/hardware-test/safe-flash.sh`.
>
> **Previous audits (2026-05-16, 2026-05-12, 2026-05-01 evening, 2026-04-30):** 2026-05-16 re-prioritized after PR #325 (v0.22.0 Runtime Presets) merged + bench-validated on 89sabers V3.9-BT. Closed by recent merges since 2026-05-12 audit: Runtime Presets export Phase A + C with 16-bit RGB scaling fix (#325 — the smoking-gun saga, full case study in `docs/HARDWARE_FIDELITY_PRINCIPLE.md` audit history), saber profile migration fixtures (#327), Fett263 import round-trip fixtures (#328), codegen int bare-literal double-wrap fix (#329), Fett263 template registry argcount fix (#330), bench validation curated presets (#331), S1 audit batch (#332). Audit doc spawned: [`docs/research/EMIT_PARSER_AUDIT.md`](research/EMIT_PARSER_AUDIT.md). Earlier audits retained below.

---

## 🧭 Open now (2026-12-25)

Sequencing and the decisions waiting on Ken live in [`DEVELOPMENT_PLAN_2026-12.md`](DEVELOPMENT_PLAN_2026-12.md).

| Item | Size | Notes |
|---|---|---|
| **Try the new features on a saber** | M | Layers, reactions, phases, live sliders, built ignitions, newer ignitions and effect looks, Live code, the newest original presets, volume and swing tuning files, screen pictures, a changed LED count, buttons other than Fett263. New in 0.25: a staff or crossguard, with one look and with a look for each blade, the new Duality, part of a blade, the crystal's own look, 26 more ignitions and retractions, another sound for an effect. None has run on one. |
| **Light painting (words in the air) on a real saber** | S | Built 2026-12-25 and checked against ProffieOS's code, and the blast button starts it since 2026-12-26. Hello There worked on the gray board that day. Open: the other words and the pictures, does the press come through every time and only one swing paint, is the picture steady when the hilt is turned, how fast a swing is still sharp, and the camera settings in the guide. Then take "pictures not tried" out of the guide, the changelog and the README. |
| **The new way to the saber: what is left** | S | Done on the gray board on 2026-12-26, from Chrome on a Mac: 19 presets twice, switching to update mode 7 times out of 7, 19 names over the cable three times (45 s, nothing sent twice), its card opened on the Mac and given back. Open: Windows, a second saber, and listening to the names. The cable takes about 37 KB a second, so a sound font of 20 MB would need 9 minutes. |
| **Building in the browser: what is left** | M | Works on this computer ([what and how](BUILDER_IN_BROWSER_PLAN.md#in-the-app)). A real saber got its software this way on 2026-12-26. Everything for the live site is ready ([going live](BUILDER_IN_BROWSER_PLAN.md#going-live)): our own smaller compiler, the step that fetches it, the licenses page. Open: the release that holds the files, other browsers and systems, a V2 pack. |
| **A stock Proffieboard** (V3.9 or V2.2) | — | Never tried. Files compile, live sliders on a V2 included. Needs a board or a report. |
| **Xenopixel V3 on a real saber** | — | A published manual (2023 and 2024 editions) numbers the effects and ignitions differently from our tables, so files may pick another look. Needs a board or the maker's own config file. |
| **Installing a file you built yourself, new version** | S | Worked once, in April 2026. The new one shares its steps with the one button, which worked on the gray board on 2026-12-25. The page for your own file hasn't been tried since. The black board is the one to try it on. |
| **A film of the real saber for the home page** | S | Next to the same blade on screen, in `LandingApp.tsx`. Ken records it, a phone video is enough. |
| **Safari, Firefox, a screen reader** | S | Nobody has checked them. |
| **The phone as hilt on more phones** | S | Works on Ken's Android phone in Brave (2026-12-26), once motion sensors are allowed for the site. Open: the new view with the whole blade on a real phone, Chrome, an iPhone, and a link opened inside the Reddit app. |
| **Bluetooth after flashing our firmware** (V3.9-BT) | — | Not tried. |
| **No profile for a plain Proffieboard V2** | S | Owners paste their own `config.h`. |
| **Smooth swing fonts with `lswing`/`hswing`** | S | Their settings live in `font_config.txt`, which we don't write. |
| **Colors in phases, Force and swing looks** | S | They can't be changed in Edit Mode on the saber. |
| **Small things from the second round of 0.25** | S | The gradient stops editor shows blue to red for a gradient design without stops of its own (seen on Two Voices). Gallery cards, My blades, the home page demo and the Randomizer always draw the Graflex hilt, and small previews don't show a flat blade's outline or cover. "All states" and GIFs show the same LEDs on both edges of a folded strip. A small dark gap at the angled emitter (Blackline) in 3D. In 3D the hint about dragging lies over a crossguard's upper blade. 3D hilts were not timed on a real phone. |
| **Remove what nothing uses** | S | `CommunityGallery`, `EasingCurvePreview`, `ColumnGrid`, `useResponsiveColumns`, `uiStore.renderMode`, the color controls that stood above every page on phones (`components/layout/mobile/{ColorRail,QuickControls,MiniSlider,ParameterSheet,ParameterSheetBody,ParameterSheetHost}.tsx`, `stores/parameterSheetStore.ts` and their tests), and the older one-column panels behind `uiStore.useABLayout`, which is always on. |
| **Deepen the presets' colors?** | M | Since 0.25 the screen shows LED numbers as light, so many built-in presets look paler, as they always did on the saber. `forLeds` would turn their old look on screen into LED numbers. Keep the 13 designs approved on a saber. Needs Ken's pick, after comparing saber and screen. |
| **The crystal close-up in full screen** | M | `CrystalRevealScene` flies into the hilt, but only for a blade layout the app never offers, so nobody has seen it. Show it for sabers with a crystal chamber, with the real hilt from `blade3d/HiltGeometry3D.ts`, or remove it with `HiltMesh`, `HiltSelector` and `cameraChoreographer`. |
| **Decisions for Ken** | — | Is 5 A the right power limit (the maker names none)? Keep `OLEDPreview`, and the board profiles only Xenopixel uses? Jedi and Sith badges on pop culture presets? Is "Universal Saber Style Engine" too much? Four showcase names end in symbols. |
| **Closer matches for older ignitions and retractions** | S–M | Some are simpler on the saber than in the preview. The reference in the app lists which. |
| **Darksaber as a card preset** | S | White covers about half the blade, by comparison with ProffieOS's code; not seen on a saber. Its verb has three color stops, so the choice is this or a plain dark blade. Needs Ken's pick. |
| ✅ ~~Preview vs. ProffieOS comparison~~ | | `scripts/preview-check/run.sh` |
| ✅ ~~Bundled firmware files~~ | | Removed from the Flash panel; they never existed. |
| ✅ ~~`app/error.tsx`~~ | | Done. |
| **Offline support** | S–M | The service worker is never registered. |
| **Web stack upgrade** (Next 14 → 16, React 19, R3F 9, Vitest) | L | Next 14 is past end of life; needs Ken's OK. |
| **ESLint + Dependabot + strict status checks** (CodeQL is there) | S | Needs Ken's OK for the lockfile and repo settings. |

---

## 🧭 What was open as of 2026-05-16 (superseded — see [`DEVELOPMENT_PLAN_2026-09.md`](DEVELOPMENT_PLAN_2026-09.md))

### Recommended next sequence

> **Re-prioritized 2026-05-16** after PR #325 shipped + bench-validated. The Runtime Presets path is now the primary "design preset → flash saber" workflow for modern vendor sabers (89sabers, Sabertrio, KR v3+). Three downstream surfaces still need rigor lift to match the standard the emit↔parser audit established: gallery preset accuracy (471 entries), multi-board codegen "don't lose anything" matrix (5 boards × ~150 BladeConfig fields), and editor messaging integration. Full sprint plan at `/Users/KK/.claude/plans/next-session-graceful-castle.md` — three-session arc, ~15-20 PRs.

1. **Multi-board codegen "don't lose anything" matrix (S1-S2).** Trace every `BladeConfig` field through every emitter (Proffie compile-flash, Proffie runtime, Xenopixel V3, CFX, Golden Harvest) and catalog PRESERVED / LOSSY / N/A / UNVERIFIED per cell. The 16-bit RGB smoking-gun bug was the canonical example of why this matters. Audit kicked off 2026-05-16 with 2 parallel agents (B1 Proffie, B2 Xeno+CFX+GH); reconciliation pass + LOSSY-but-fixable PRs in session 2. Output: `docs/research/MULTI_BOARD_FIELD_COVERAGE_2026-05-16.md`.
2. **Sound-font silent-failure pre-check (S2 feature).** Currently missing — `apps/web/lib/zipExporter.ts` accepts a `fontName` reference but never validates that the referenced font folder exists on the user's SD card. Reuse pattern: `EngineOnlyWarningModal.tsx` + `engineOnlyWarningStore.ts` from PR #320. Hard scope: pre-flash modal only, NO font manager redesign. ~3-4h.
3. **Gallery preset accuracy + description enrichment (471 presets, S1-S3).** ~50% of descriptions are minimal stubs per scoping survey; legacy entries drifted from canonical references. Audit kicked off 2026-05-16 with 4 parallel agents (A1 creative-community 114, A2 pop-culture 132, A3 legends 68, A4 canon-era + animated + ext-univ + showcase 157). Fix-PR sprint in session 2 (one PR per era), description enrichment in session 3 (8 parallel agents with shared voice anchor `card-templates.ts`). Output: `docs/research/GALLERY_AUDIT_2026-05-16_*.md`.
4. **Renderer-level golden-hash full coverage** (PR #315 in flight). PR #307 shipped the card-snapshot + drawBlade harness; expanded 9 → 28 cases post-release. Remaining gap is inline-only code in `BladeCanvas.tsx`: ignition-flash radial burst (lines 1320–1331), motion-ghost swing trail (1210–1273), topology overlays for crossguard + triple fans (1537–1686), ambient mip-2 luma coupling (1346–1383). Extraction-then-test is the prerequisite for `lib/blade/*` follow-on work and Visualizer Phase 2D post-processing.
5. ✅ *Solved 2026-12-23: we were flashing the wrong file.* **V3.9-BT flash R&D — ST-Link bench session (newly added 2026-05-17).** Custom-firmware flash on the 89sabers V3.9-BT consistently fails (8/8 attempts). Wiring ST-Link/SWD to the bench board and single-stepping from reset is the highest-leverage next experiment to characterize the Bank 1 → Bank 2 boot handoff and identify the validation gate that custom firmware fails. Full plan at [`docs/research/V39BT_FLASH_NEXT_STEPS.md`](research/V39BT_FLASH_NEXT_STEPS.md). Cost: ~$25 hardware + ~2-4h bench time. Outcome unlocks (or definitively forecloses) custom-flash support for the BT chassis family.
6. **Hardware Profiles MVP (v0.17 priority — fallback path).** Demoted from #1 because runtime presets sidestep the flash workflow for the 95% case. Still matters for: (a) older DIY builds that don't ship `SAVE_PRESET`, (b) users who want to add new blade-style algorithms beyond what their factory firmware compiles in, **(c) any BT-equipped vendor chassis once #5 above unblocks them**. Full plan in [`HARDWARE_COMPATIBILITY_STRATEGY.md`](research/HARDWARE_COMPATIBILITY_STRATEGY.md) §4–§5.
6. **Factory Config Import (v0.18 — the safety net for unprofiled chassis).** Companion to #5. User pastes their factory `config.h` once; KyberStation preserves their `CONFIG_TOP` + `BladeConfig` + prop defines verbatim and emits only the `presets[]` array. ~2-week sprint. Unblocks any vendor we haven't profiled yet.
7. ✅ **Wave 8 / Prop File Editor Level 2 — button routing sub-tab** — shipped 2026-05-16/17 ([#354](https://github.com/kenkoller/KyberStation/pull/354)–[#356](https://github.com/kenkoller/KyberStation/pull/356)). Original note: All 8 aux/gesture modulators already registered in `packages/engine/src/modulation/registry.ts`; `ModulatorPlateBar` already renders Button + Gesture categories. The remaining surface is the routing-sub-tab UI + binding shape extensions in `bladeStore`. Pre-shipped infrastructure makes this an L scope (~6–8h, splittable into 3 M-scope agent dispatches).
8. **Visualizer Phase 2C — 3D mouse interaction.** Phase 2A+2B shipped via PR #301. Phase 2C adds orbit-rotation from drag, swing-sim from drag velocity, click→clash, hold→lockup. **Polish.**
9. **Crystal Vault panel + Re-attunement UI.** Long-standing design debt from `docs/KYBER_CRYSTAL_3D.md`. M-L scope; needs Ken's UX confirmation on entry-point shape. **Polish.**
10. ✅ *Done: those panels are gone.* **Mobile shell migration to Sidebar + MainContent.** Currently 4-tab swipe UI + `MergedDesignPanel`. Migration would unblock retiring `DesignPanel.tsx`, `DynamicsPanel.tsx`, `MergedDesignPanel`, and `uiStore.activeTab` together. Needs UX judgment on drawer vs bottom-sheet pattern at 375px. **Polish.**

### Recently shipped (consolidating)

- ✅ **ProffieOS Runtime Presets export — Phase A + Phase C (v0.22.0)** — Shipped via PR #325 on 2026-05-16. Codegen emitter at `packages/codegen/src/emitters/ProffieRuntimeEmitter.ts`. Live deliverability table at `apps/web/lib/deliverability.ts`. Smoking-gun 16-bit RGB scaling fix at commit `45737f2` (the bug that cost 6h of bench time and now anchors the encoding-contracts section in `HARDWARE_FIDELITY_PRINCIPLE.md`). Empirically validated on 89sabers V3.9-BT 2026-05-16.
- ✅ **`v0.21.1` patch tag** — Shipped 2026-05-12 (PR #314, codename "Polyglot Release"). 118 commits since `v0.20.3`. See CHANGELOG.md `[0.21.1]`.

### Still open — full list

| Item | Source | Scope | Notes |
|---|---|---|---|
| **ProffieOS Runtime Presets — Phase B (color override)** | [`PROFFIEOS_RUNTIME_PRESET_FORMAT.md`](research/PROFFIEOS_RUNTIME_PRESET_FORMAT.md) | M | Emit `style=builtin N M R,G,B …` with positional args mapping to compiled style's `RgbArg<N>` slots. Needs per-chassis schema validation (89sabers V3.9-BT, Sabertrio) before shipping. v0.18 target. |
| **ProffieOS Runtime Presets — Phase C (parameterized verbs)** | [`PROFFIEOS_RUNTIME_PRESET_FORMAT.md`](research/PROFFIEOS_RUNTIME_PRESET_FORMAT.md) | M-L | Use `standard`/`advanced`/`fire` verbs to build presets independent of factory bank. Requires `DISABLE_BASIC_PARSER_STYLES` not set (the default for Fett263 prop). Post-v0.18. |
| **ProffieOS Runtime — import existing presets.ini** | [`PROFFIEOS_RUNTIME_PRESET_FORMAT.md`](research/PROFFIEOS_RUNTIME_PRESET_FORMAT.md) | M | Round-trip editing: read the saber's current `presets.ini` into KyberStation's editor, modify, write back. Unlocks "edit my saber's existing presets" instead of "replace them." |
| **Renderer-level golden-hash full coverage** (partial) | `HARDWARE_FIDELITY_PRINCIPLE.md` audit history | M | Engine-side (PR #112) + card-snapshot drawers (PR #307) shipped. `drawWorkbenchBlade` matrix expanded 9 → 28 cases in a post-release follow-up (PR #315). **Remaining**: extract + test the inline-only `BladeCanvas.tsx` code (ignition flash, motion ghost, topology overlays, ambient wash). Prerequisite for Visualizer Phase 2D post-processing extensions. |
| ✅ **Wave 8 / Prop File Editor Level 2 — button routing sub-tab** (shipped #354–#356) | [`MODULATION_ROUTING_v1.1_IMPL_PLAN.md`](MODULATION_ROUTING_v1.1_IMPL_PLAN.md) | L | Engine + UI registry already in place. Splittable into engine slot expansion + codegen templates + UI binding-shape updates. |
| **Wave 6 follow-on — composer slot expansion** | `CLAUDE.md` overnight recap | L | Per-channel RGB (`Mix<driver, ColorLow, ColorHigh>` restructuring) + timing scalars. Deeper AST work in codegen. |
| **Visualizer Phase 2C — 3D mouse interaction** | [`VISUALIZER_UPGRADE_PLAN.md`](VISUALIZER_UPGRADE_PLAN.md) | M | Orbit rotation, swing sim from drag velocity, click→clash, hold→lockup. |
| **Visualizer Phase 2D — 3D post-processing** | [`VISUALIZER_UPGRADE_PLAN.md`](VISUALIZER_UPGRADE_PLAN.md) | M | UnrealBloomPass, polycarbonate diffusion, motion blur. Builds on shipped Phase 2A+2B (PR #301). |
| **Crystal Vault panel + Re-attunement UI** | [`KYBER_CRYSTAL_3D.md`](KYBER_CRYSTAL_3D.md) | M-L | Designed, not built. Needs UX confirmation on shape. |
| **Mobile shell migration to Sidebar + MainContent** | `CLAUDE.md` left-rail overhaul | M | Needs UX call on drawer vs bottom-sheet pattern. Unblocks 3-file retirement. |
| **Phone-camera QR scan validation** | `CLAUDE.md` v0.12.0 deferred | S | Hardware-gated. |
| **`<HiltMesh>` extraction from `BladeCanvas3D.tsx`** | `CLAUDE.md` v0.12.0 deferred | S | Mechanical; do as part of any 3D-renderer follow-up. |
| **Real-saber demo GIFs (15-20s)** | [`LAUNCH_ASSETS.md`](LAUNCH_ASSETS.md) | S (Ken's hardware shoot) | "Single most impactful asset" per launch assets doc. |
| **Cross-OS hardware sweep — Windows / Linux + V2 / V3-OLED** | [`HARDWARE_VALIDATION_TODO.md`](HARDWARE_VALIDATION_TODO.md) | M | Community-driven post-launch. |
| **Item B Safari BladeCanvas bloom** | P31 audit 2026-04-27 | M | Bloom pipeline `lighter` composite differs subtly in Safari WebKit. Ken's hands-on debug. |
| **Sub-1024 layout pass (full)** | `CLAUDE.md` Ken's #2 | M | PR #277 cleared brand drift + status bar BOARD-BOARD dedup; full breakpoint pass still open. |
| **Fett263 Prop File Editor Level 3 — custom prop file generation** | [`POST_LAUNCH_BACKLOG.md`](POST_LAUNCH_BACKLOG.md) prop-editor table | XL | Visual state machine → compilable `*_buttons.h`. Evaluate community demand after Level 1 (shipped #305) + Wave 8 land. |
| ✅ **Modulation v1.1 full feature set** | [`MODULATION_ROUTING_ROADMAP.md`](MODULATION_ROUTING_ROADMAP.md) | XL | Replaced by live routing (December 2026), on V3.9 and V2.2. Not tried on a saber. |
| **Modulation v1.2 Creative** | same | XL | Chains + macros + LFO + conditionals + snapshots + sidechain + UDFs. |
| **Modulation v1.3 Advanced** | same | XL | Envelope followers + step sequencers + `ModulationGraphPanel` + community UDF library + gesture recording. |
| **Sound Font Library + Custom Presets + Card Presets** | [`SOUND_FONT_LIBRARY_AND_CUSTOM_PRESETS.md`](SOUND_FONT_LIBRARY_AND_CUSTOM_PRESETS.md) | XL (3 phases) | Phase A: user preset store + save flow + browser UI. Phase B: font library directory picker. Phase C: card preset data model + composer + storage budget integration. |
| **Multi-Blade Workbench** | [`MODULATION_ROUTING_ROADMAP.md`](MODULATION_ROUTING_ROADMAP.md) | XL | Channel-strip UI for dual-blade / saberstaff / crossguard. |
| **Preset Cartography continued** | `CLAUDE.md` upcoming sprints | L-XL ongoing | PR #307 added 40 (Harry Potter / Halo / SWTOR / Clone Wars Council). More franchises queued: KOTOR, animated series deep-cuts, Visions Vol 2, cross-franchise. |
| **Xenopixel Phase 5B — hardware validation** | [`XENOPIXEL_IMPLEMENTATION_PLAN.md`](XENOPIXEL_IMPLEMENTATION_PLAN.md) | M | Requires physical Xenopixel V3 hardware. |
| **Xenopixel Phase 5C — BLE integration (stretch)** | same | XL | Depends on reverse-engineering Xeno Configurator APK. |
| **Bluetooth wireless updates (v0.17+ target)** | [`BLUETOOTH_FEASIBILITY.md`](research/BLUETOOTH_FEASIBILITY.md) §9 | XL | Port Fredrik's `profezzorn/lightsaber-web-bluetooth` POC. Replacement 89sabers V3.9-BT board arrived 2026-05-14; hardware-verification template at `BLUETOOTH_FEASIBILITY.md` §9 captures USB-CDC baseline + Feasycom advertising. Full BT verification deferred — Hubinette PoC's "BLE" button silently no-ops (Brave Web BT flag suspect; not investigated). Stub files to create once §9's BT section fills in: `apps/web/lib/webbluetooth/constants.ts` + `types.ts` (mirror `lib/webusb/` pattern). |
| ~~**Vendor board profile selector (v0.17 priority)**~~ | ~~[`SESSION_2026-05-14_V39BT_BENCH.md`](archive/SESSION_2026-05-14_V39BT_BENCH.md)~~ | ~~L~~ | **✅ Shipped.** Chassis picker infrastructure landed via PR #319 (`packages/hardware-profiles/` package + `ChassisPicker.tsx` + export-time guards + `CUSTOM_PASTE_PROFILE_ID` sentinel). Seed profiles shipped: stock Proffieboard V3 + 89sabers V3.9 (PR #319) + Sabertrio Standard (PR #321) + 89sabers V3.9-BT (this PR — first profile where a vendor chassis ships with bench-evidence-backed CONFIG_TOP + dual-blade topology + Fett263 gesture suite + `ENABLE_SERIAL`). 4 profiles registered in `ALL_PROFILES`; `byId('89sabers-v3.9-bt')` resolves end-to-end through `profileToConfigOptions` → `buildConfigFile`. **Real-hardware boot of the 89sabers V3.9-BT profile is still pending Ken's next bench session** — emitted `config.h` matches the factory chassis shape but the 2026-05-14/15 V3.9-BT bench attempts boot-looped, residual delta is in vendor `89sabers-config.h` source not publicly available. For V3.9-BT users today: **runtime presets path** (bench-validated 2026-05-16, PR #325 + #331) is the recommended workflow. Additional vendor profiles (89sabers Kylo crossguard, KR Sabers V3, Saberbay V3, Vader's Vault Goth-3) tracked in [`HARDWARE_COMPATIBILITY.md`](HARDWARE_COMPATIBILITY.md) as TBD pending test boards + community PRs. |
| **Factory config import (v0.18 ergonomics)** | [`SESSION_2026-05-14_V39BT_BENCH.md`](archive/SESSION_2026-05-14_V39BT_BENCH.md) | M-L | Companion to vendor profile selector. Users with non-vendor chassis (DIY, custom builds, vendors we don't profile) paste their factory `config.h` once. KyberStation preserves their `BladeConfig blades[]` + `#define`s verbatim, emits only the `presets[]` array. Safe-by-default — only touches what's known safe to touch. |
| ~~**End-user boot diagnostic workflow**~~ | ~~[`SESSION_2026-05-14_V39BT_BENCH.md`](archive/SESSION_2026-05-14_V39BT_BENCH.md)~~ | ~~S (doc)~~ | **✅ Shipped 2026-05-17.** New [`FLASH_GUIDE.md` §9 — If the flash fails — capture boot logs](FLASH_GUIDE.md#9-if-the-flash-fails--capture-boot-logs). Covers when to capture, how to attach serial (macOS / Linux / Windows / WSL2), what to capture (5s of init), clean detach, and what to paste in a GitHub issue (boot log + vendor + KyberStation version + path used + expected-vs-actual). Cross-linked from §8 Flash failure path, §11 Vendor boards, §13 Troubleshooting, and §12 Recovery so it's discoverable from every "my saber won't boot" entry point. |
| ~~**Vendor compatibility matrix (public doc)**~~ | ~~[`SESSION_2026-05-14_V39BT_BENCH.md`](archive/SESSION_2026-05-14_V39BT_BENCH.md)~~ | ~~S~~ | **✅ Shipped 2026-05-17.** New [`docs/HARDWARE_COMPATIBILITY.md`](HARDWARE_COMPATIBILITY.md): 9 first-mover rows covering 89sabers V3.9-BT (❌ default / ✅ runtime presets, bench-validated 2026-05-16 via PR #325 + #331), Sabertrio Standard (⚠ partial, experimental profile stub), 89sabers V3.9 non-BT / stock Proffieboard V3.9 / V2.2 / 89sabers Kylo / KR Sabers / Saberbay / Vader's Vault / other (all TBD pending test boards). Each row covers vendor, ProffieOS version, default-works status, config delta, recommended path (default / vendor profile / custom-paste / runtime presets), last-tested date + PR ref, and notes. Includes "How to add a chassis" community-PR instructions cross-referencing the new boot-diagnostic workflow. Cross-linked from `FLASH_GUIDE.md`'s See-also section. |
| **Next.js 14 → 15 upgrade (v0.17+ target)** | [`NEXTJS_15_UPGRADE_PLAN.md`](research/NEXTJS_15_UPGRADE_PLAN.md) | M (3-5h mechanical) | Forced React 18 → 19 jump is the main risk; deferred to stabilization slot. |

---

---

## 2026-04-27 overnight session — what shipped (14 PRs)

Full archive at [`docs/archive/SESSION_2026-04-27_OVERNIGHT.md`](archive/SESSION_2026-04-27_OVERNIGHT.md). Handoff for next session at [`docs/archive/NEXT_SESSION_HANDOFF.md`](archive/NEXT_SESSION_HANDOFF.md).

✅ **Closed by overnight session:**
- Sidebar IA reorganization (PR #89) → SETUP / DESIGN / REACTIVITY / OUTPUT
- Sidebar A/B Column Layout v2 — Phases 2 + 3 (PRs #91 + #94) → blade-style + color + ignition-retraction migrated; Phase 4+ remains open
- Settings consolidation (PR #90) → 3 dup sections deleted
- Light-theme blade bloom theme-gating (PR #88)
- Safari MiniSaber halo banding (PR #92, box-shadow swap)
- Aurebesh font variants (PR #93, 4-variant picker)
- Surprise Me preserves user's ledCount (PR #95)
- Hardware blade-length tables aligned to community-standard 144 LEDs/m density (PR #96) + Strip Config + Topology marked WIP
- BladeConfig.hiltId typing + faction predicates + CardTheme tokens (PR #86, all bundled earlier in night)
- P29 axe-core a11y violations (PR #84)
- Hardware validation v0.15.0 close-out (PR #85, `scripts/hardware-test/build-modulation-test-config.mjs`)

🔴 **New items added by the overnight session** (status as of 2026-05-01 evening audit):
- **Safari BladeCanvas bloom** — bloom renders dramatically narrower than Chromium. Padding-mip approach attempted; didn't fully resolve. Defer to focused future session with proper Safari debugging. Recommend Brave/Chrome/Edge in launch comms. **🔴 Still open** — needs Ken's hands-on Safari debugging.
- ~~**BLADE_LENGTHS source-of-truth lift**~~ — **✅ Shipped via [PR #99](https://github.com/kenkoller/KyberStation/pull/99) on 2026-04-28.** New `apps/web/lib/bladeLengths.ts` derives the canonical table from engine `BLADE_LENGTH_PRESETS`; 5 prior call sites all consume it.
- ~~**Strip Configuration — wire visual blade thickness**~~ — **✅ Shipped via [PR #108](https://github.com/kenkoller/KyberStation/pull/108) on 2026-04-29.**
- ~~**Topology — multi-segment renderer for Triple / Inquisitor**~~ — **✅ Shipped via [PR #109](https://github.com/kenkoller/KyberStation/pull/109) on 2026-04-29.**
- ~~**Community Gallery — connect to real data source**~~ — **✅ Shipped via [PR #211](https://github.com/kenkoller/KyberStation/pull/211).** `CommunityGallery.tsx` now fetches from `${basePath}/community-gallery.json` with a 3-branch fallback chain: fresh fetch → 30-min localStorage cache → hardcoded `PLACEHOLDER_STYLES` offline safety net. Sample JSON at `apps/web/public/community-gallery.json` (5 entries, same data as the previous in-component placeholder). PR-moderated updates per `docs/COMMUNITY_GALLERY.md` going forward. +9 tests covering all 3 branches + cache TTL + malformed JSON + non-OK response.
- ~~**Sidebar A/B Phase 4+**~~ — **✅ Done — 6/6 sections complete as of 2026-04-29 late.** See v0.15.x row below for PR list.

---

## v0.15.x — patch sprint (post-hardware-validation)

Tracks small-to-medium items that should land soon after launch, scoped to one or two-day sessions.

| Item | Source | Scope | Notes |
|---|---|---|---|
| ~~Wave 7 — Kyber Glyph v2 modulation round-trip encoder body~~ | ~~MODULATION_ROUTING_v1.1_IMPL_PLAN.md~~ | ~~M~~ | **✅ Done — landed via [PR #72](https://github.com/kenkoller/KyberStation/pull/72) on 2026-04-27.** Auto-bumps glyph version byte 1 → 2 when modulation present; old clients see version error vs silent strip. +16 round-trip tests. |
| ~~**Marketing site re-implementation**~~ | ~~(was PR #32, now closed-and-deferred)~~ | ~~L~~ | **✅ Done.** Pages shipped via [PR #179](https://github.com/kenkoller/KyberStation/pull/179) (marketing-site-pages) on 2026-04-30 night: `/features`, `/showcase`, `/changelog`, `/faq`. The remaining `/community` page + `docs/MARKETING_SITE.md` architecture reference shipped 2026-05-01 evening as a focused follow-up to the closed PR #32. The community page reuses main's `MarketingHeader`/`MarketingFooter` bookends + inline section structure rather than the never-shipped `MarketingShell`/`MarketingHero`/`MarketingSection` primitives the original PR proposed. SEO infra (`robots.txt` / `sitemap.xml` / `siteConfig.ts`) shipped pre-launch in PR #69. Marketing site GIFs shipped via PR #184 (Sprint 3) + PR #185 (bloom fix). |
| ~~**Sidebar IA reorganization**~~ | ~~[`docs/SIDEBAR_IA_AUDIT_2026-04-27.md`](archive/SIDEBAR_IA_AUDIT_2026-04-27.md)~~ | ~~M~~ | **✅ Done — landed via [PR #89](https://github.com/kenkoller/KyberStation/pull/89) on 2026-04-27.** SETUP / DESIGN / REACTIVITY / OUTPUT regrouping shipped; duplicate ignition/retraction pickers + duplicate Board picker triggers consolidated. |
| ~~**Sidebar A/B Column Layout v2**~~ | ~~[`docs/SIDEBAR_AB_LAYOUT_v2_DESIGN.md`](SIDEBAR_AB_LAYOUT_v2_DESIGN.md)~~ | ~~L~~ | **✅ Done — 6/6 sections complete as of 2026-04-29 late.** blade-style (PR #91), color + ignition-retraction (PR #94), combat-effects (PR #98), my-saber (PR #100), audio (PR #101), routing (PR #105), gallery (PR #107), **output (PR #121)**. |
| ~~**`useSharedConfig` URL handler test**~~ | ~~[`docs/SABER_CARD_AUDIT_2026-04-27.md`](archive/SABER_CARD_AUDIT_2026-04-27.md) P1~~ | ~~S~~ | **✅ Done** — `apps/web/tests/useSharedConfig.test.ts` exists with 8 tests covering `?s=<glyph>` decode, `loadPreset` invocation, URL strip-after-decode, malformed glyph, version error, hash-fallback. `@testing-library/react` is in deps. |
| ~~**Hilt Library Stage 2 — 7 canon-character assemblies**~~ | ~~[`docs/HILT_STAGE_2_BRIEFING.md`](HILT_STAGE_2_BRIEFING.md)~~ | ~~L~~ | **✅ Done — landed via [PR #79](https://github.com/kenkoller/KyberStation/pull/79) on 2026-04-27** + follow-up fix `a1ec4e3`. All 7 assemblies + 29 parts shipped. The `~/.claude/plans/i-would-like-to-woolly-turtle-agent-a7508824b8adc4c43.md` plan file is now superseded; can be archived. |
| ~~**Module extraction `lib/blade/*` from `BladeCanvas.tsx`**~~ | ~~`CLAUDE.md` v0.14.0 entry~~ | ~~M~~ | **✅ Done — landed via [PR #177](https://github.com/kenkoller/KyberStation/pull/177) on 2026-04-30 night.** Pipeline extracted to 10 modules under `apps/web/lib/blade/`: `pipeline.ts`, `bloom.ts`, `rasterizer.ts`, `glowProfile.ts`, `colorMath.ts`, `colorSpace.ts`, `canvasHilt.ts`, `ledBuffer.ts`, `stripConfiguration.ts`, `types.ts`. Pixel-identical refactor (renderer golden-hash unchanged across all 9 cases). MiniSaber + SaberCard can now adopt the shared pipeline. |
| **Golden-hash blade-render regression tests** | `CLAUDE.md` v0.14.0 entry | M | **🟡 Engine-side done** via [PR #112](https://github.com/kenkoller/KyberStation/pull/112) on 2026-04-29 (33 cases hashing `captureStateFrame` LED buffers — protects engine drift). **Renderer-side still TBD** — needs `canvas` (npm) to capture rendered pixel buffers from the BladeCanvas pipeline. Renderer-level tests are the explicit prerequisite for Item K module extraction below. |
| **Card snapshot golden-hash tests (20 layout × theme combos)** | `CLAUDE.md` Share Card v2 entry | M | Same harness shape as the blade-render tests, applied to the saber card pipeline (4 layouts × 5 themes = 20 combos). Lock down regressions in `cardSnapshot.ts`. |
| ✅ *Done: those panels are gone.* **Mobile shell migration to Sidebar + MainContent** | `CLAUDE.md` left-rail overhaul entry | M | Mobile shell still uses 4-tab swipe UI + `MergedDesignPanel`. Once mobile migrates, `DesignPanel.tsx`, `DynamicsPanel.tsx`, `MergedDesignPanel`, and `uiStore.activeTab` can all leave together. **Needs UX judgment call** on drawer vs bottom-sheet pattern at 375px. |
| ~~**Custom color popover**~~ | ~~`CLAUDE.md` left-rail overhaul entry~~ | ~~S~~ | **✅ Explicitly dropped 2026-04-29** per Ken — existing pattern (Custom chip jumps to deep Color section) has a documented intentional reason ("the deep panel already does the job; no benefit to maintaining two custom-color surfaces"). |
| ~~**MGP thumbnail crispness**~~ | ~~`CLAUDE.md` left-rail overhaul entry~~ | ~~S~~ | **✅ Done — landed via [PR #117](https://github.com/kenkoller/KyberStation/pull/117) (infra) + [PR #125](https://github.com/kenkoller/KyberStation/pull/125) (26 compact 24×24 SVGs) on 2026-04-29.** Optional `compactThumbnail` field on registry entries; QuickTransitionPicker renders natively at 24×24 when present, falls back to scale-down when absent. |
| **Cross-OS hardware sweep — Windows / Linux + V2 / V3-OLED** | [`HARDWARE_VALIDATION_TODO.md`](HARDWARE_VALIDATION_TODO.md) | M | Phase A/B/C ✅ on macOS + V3.9 + Brave (Chromium). Windows WebUSB driver (WinUSB) historically fragile; Linux udev rules common sharp edge. Community-driven post-launch — invite reports via the launch Reddit post per `LAUNCH_PLAN.md`. |
| **Code-level TODOs sweep** | grep results | S each | ~~`WorkbenchLayout.tsx:669` (theme-row cap)~~ ✅ shipped via [PR #110](https://github.com/kenkoller/KyberStation/pull/110) · ~~`DeliveryRail.tsx:210` + `StatusBar.tsx:170,238` (global WebUSB store)~~ ✅ shipped via PR #104 · ~~`useClickToRoute.ts` (bladeStore-modulation-patch cleanup)~~ ✅ shipped via [PR #113](https://github.com/kenkoller/KyberStation/pull/113) on 2026-04-29 · ~~`packages/engine/src/modulation/sampler.ts` (v1.1 preon/ignition/retraction progress + `BladeConfig.clashDecay`)~~ ✅ shipped via [PR #114](https://github.com/kenkoller/KyberStation/pull/114) (clashDecay) + [PR #123](https://github.com/kenkoller/KyberStation/pull/123) (preon/ignition/retraction progress) on 2026-04-29 · ~~`BladeHardwarePanel.tsx` + `PowerDrawPanel.tsx` (left-rail-overhaul consumer migration)~~ ✅ files no longer exist on disk (verified 2026-05-01 afternoon — both `apps/web/components/editor/BladeHardwarePanel.tsx` and `PowerDrawPanel.tsx` deleted in earlier session, drift-bit cleared) · ~~`GradientBuilder.tsx`~~ ✅ shipped 2026-05-01 evening — `GradientRegion` + `GradientBuilder` consolidated into `apps/web/lib/gradient/` (`useGradientEditor` hook + `<GradientEditor>` inline + `<GradientEditorPanel>` collapsible variants); `GradientBuilder.tsx` deleted; ColorPanel/ColorColumnB/BladeStyleColumnB all consume the shared module. **Code-level TODOs sweep cluster is now fully closed.** |
| ~~Dead-code cleanup (BladeCanvas3DWrapper + canvasMode)~~ | ~~CLAUDE.md 1.5x entry~~ | ~~S~~ | **✅ Done — landed via [PR #75](https://github.com/kenkoller/KyberStation/pull/75) on 2026-04-27.** Removed `BladeCanvas3DWrapper.tsx` (orphan) + `CanvasMode` type / `canvasMode` field / `setCanvasMode` setter from `uiStore.ts`. Persisted state from older sessions silently no-ops on next load (no migration shim needed since nothing reads). |
| ~~**Dead-code cleanup — `GradientBuilder.tsx` consumer-migration stub**~~ | ~~grep results~~ | ~~S~~ | **✅ Shipped 2026-05-01 evening.** Extracted `GradientRegion` from `ColorPanel.tsx` into a new `apps/web/lib/gradient/` module: `types.ts` + `colorUtils.ts` + `useGradientEditor.ts` (shared state machine hook) + `InterpolationPicker.tsx` + `GradientEditorBody.tsx` + `GradientEditor.tsx` (exports `<GradientEditor>` inline shape and `<GradientEditorPanel>` CollapsibleSection-wrapped shape) + `index.ts` public surface. ColorPanel.tsx now consumes `<GradientEditor />`; ColorColumnB.tsx + BladeStyleColumnB.tsx consume `<GradientEditorPanel persistKey="..." />`. `GradientBuilder.tsx` deleted. +21 new SSR tests in `tests/gradientEditor.test.tsx`; 2191 → 2212 web tests; typecheck clean across 10 packages. Browser-verified end-to-end (mode-switch, click-to-add-stop, delete-stop, keyboard-delete) at desktop 1440×900. |
| ~~`BladeConfig.hiltId` type declaration~~ | ~~`CLAUDE.md` Share Card v2 follow-ups~~ | ~~S~~ | **✅ Done** — landed in commit `0a1a54e` on 2026-04-27. `hiltId?: string` declared on `BladeConfig`; `(config as unknown as { hiltId?: string }).hiltId` cast dropped from `card/drawHilt.ts`. |
| ~~Faction heuristic refactor in `chips.ts`~~ | ~~`CLAUDE.md` Share Card v2 follow-ups~~ | ~~S~~ | **✅ Done** — landed in commit `0a1a54e` on 2026-04-27. `isGreenHue` / `isBlueHue` siblings added to `lib/crystal/types.ts`; `chips.ts` `factionForConfig()` now composes them with an explicit `r < 80` gate (preserves amethyst → Grey). +14 test cases for the new predicates in `tests/crystalTypes.test.ts` shipped 2026-04-28. |
| ~~**`CardTheme` token expansion**~~ | ~~`CLAUDE.md` Share Card v2 follow-ups~~ | ~~S~~ | **✅ Done** — `vignetteColor` + `watermarkColor` + `hiltAccent` tokens already on `CardTheme` in `apps/web/lib/sharePack/card/cardTypes.ts` (lines 126/132/138) and populated per-theme in `cardTheme.ts`. The big `◈` watermark glyph was retired during the same pass per the comment at `drawBackdrop.ts:96`. |
| ~~**Light-theme blade bloom theme-gating**~~ | ~~`CLAUDE.md` Share Card v2 follow-ups~~ | ~~S~~ | **✅ Done — landed via [PR #88](https://github.com/kenkoller/KyberStation/pull/88) on 2026-04-27.** `drawBlade` consumes a `lightBackdrop` flag derived from `theme.id === 'light'` and switches `lighter` → `screen` composite over the paper-white backdrop to prevent saturation clipping. |
| ~~**Saber GIF Sprint 2**~~ | ~~[`SABER_GIF_ROADMAP.md`](SABER_GIF_ROADMAP.md)~~ | ~~M~~ | **✅ Done — landed via [PR #80](https://github.com/kenkoller/KyberStation/pull/80) on 2026-04-27** (`e55da9a feat(gif-sprint-2): per-variant ignition + retraction picker GIFs`). 19 ignition + 13 retraction animated GIFs, build script, and `MiniGalleryPicker` wiring all shipped. The 2026-04-29 late session stuck agent had the same assignment — written off cleanly per 2026-04-30 session (worktree removed, branch deleted). |
| ~~**`useAudioEngine` singleton consolidation**~~ | ~~[PR #124](https://github.com/kenkoller/KyberStation/pull/124) follow-up~~ | ~~M~~ | **✅ Done — landed via [PR #176](https://github.com/kenkoller/KyberStation/pull/176) on 2026-04-30 night.** Module-scope singleton at `apps/web/lib/audioEngineSingleton.ts` (797 lines). All 6 consumers (`WorkbenchLayout`, `AppShell`, `SoundFontPanel`, `AudioColumnA`, `AudioColumnB`, `useAudioSync`) now share ONE `AudioContext` + `FontPlayer` + `AudioFilterChain` + master gain + SmoothSwingEngine. Chrome's per-origin AudioContext cap (~6) is no longer hit. The sentinel tests in `useAudioEngine.test.ts` + `useAudioEngine.swingHum.test.ts` were retargeted to read the singleton's contracts; new `audioEngineSingleton.test.ts` pins the single-AudioContext invariant. |

## v0.16.0 — feature sprint

Multi-day work or architecturally heavier items.

| Item | Source | Scope | Notes |
|---|---|---|---|
| ✅ **Wave 8 — Button routing sub-tab + aux/gesture-as-modulator plates** (shipped #354–#356) | [`MODULATION_ROUTING_v1.1_IMPL_PLAN.md`](MODULATION_ROUTING_v1.1_IMPL_PLAN.md) | L (~6-8 h) | New ROUTING sub-tab inside Inspector. Maps button events (aux click/hold/gesture) to actions per prop file; adds 8 new modulator plates. Also serves as **Prop File Editor Level 2** (see tiered plan below). |
| **Wave 6 follow-on — composer slot expansion** | `CLAUDE.md` overnight recap | L | v1.1 Core ships shimmer-Mix only. Per-channel RGB (`Mix<driver, ColorLow, ColorHigh>` restructuring) + timing scalars. Deeper AST work per the PR #60 body. |
| ~~**UX item #16 — Figma color model (opacity + blend modes)**~~ | ~~[`NEXT_SESSIONS.md`](archive/NEXT_SESSIONS_2026-04-22.md)~~ | ~~M~~ | **Superseded / dropped** — Per Ken's 2026-04-29 decision invoking the Hardware Fidelity Principle: non-emittable blend modes (`add`, `multiply`, `screen`, `overlay`) violate the principle because the codegen never emitted them. The correct path was audit-and-tighten, not expansion. PR #116 closed the existing violation (5-mode `BlendMode` union → `'normal'` literal) and documented the principle. Going forward any blend mode MUST have a verified ProffieOS emission path before shipping. This item will not be revisited as originally specified. |
| ~~**Hilt Library Stage 2 — 29 new parts across 7 assemblies**~~ | ~~[`HILT_STAGE_2_BRIEFING.md`](HILT_STAGE_2_BRIEFING.md)~~ | ~~L~~ | **✅ Done — landed via [PR #79](https://github.com/kenkoller/KyberStation/pull/79) on 2026-04-27** (duplicate of v0.15.x row). |
| ~~**Saber GIF Sprint 3**~~ | ~~[`SABER_GIF_ROADMAP.md`](SABER_GIF_ROADMAP.md)~~ | ~~M~~ | **✅ Done — landed via [PR #184](https://github.com/kenkoller/KyberStation/pull/184) on 2026-04-30 night** (3 marketing showcase GIFs salvage). Bloom polish follow-up shipped via [PR #185](https://github.com/kenkoller/KyberStation/pull/185). |

## Prop File Editor (tiered roadmap)

Triggered by Reddit user feedback (2026-05-08): user has a custom Proffieboard control scheme with countdown beep cycling for font/ignition/blade-style switching and asked if KyberStation can configure that. Three tiers, each independently shippable. Existing infrastructure: `PropFileProfile` registry at `apps/web/lib/propFileProfiles.ts` (6 prop files, each with the events it really sends), 8 aux/gesture modulators in `packages/engine/src/modulation/registry.ts`, `ModulatorPlateBar` already renders Button + Gesture categories.

| Item | Scope | Notes |
|---|---|---|
| **Level 1: Fett263 #define configurator** | M (1-2 sessions) | Toggle panel for ~30-40 Fett263 #defines (`FETT263_EDIT_MODE_MENU`, `FETT263_MULTI_PHASE`, gesture controls, etc.). Emits `#define` block at top of config.h. Similar shape to `XenoSettingsPanel`. Covers ~90% of Proffie users who just need to toggle features on/off. |
| ✅ **Level 2: Button routing sub-tab (Wave 8)** — shipped #354–#356 | L (~6-8h) | Tracked in v0.16.0 table above. Maps button/gesture events to effects and modulation targets visually. All 8 aux/gesture modulators already registered; `ModulatorPlateBar` renders Button + Gesture categories. |
| **Level 3: Custom prop file generation** | XL (weeks-months) | Visual state machine editor generating complete custom `*_buttons.h` files. Would support custom countdown sequences, font cycling logic, audio feedback triggers. Requires modeling ProffieOS's full event system and generating valid compilable C++. Evaluate community demand after Level 1 + Wave 8 ship. |

Recommended sequence: Level 1 first (highest user coverage, lowest effort), then Wave 8 (already planned), then evaluate Level 3 based on demand.

---

## v0.16.0+ / longer sprints

Multi-week / cross-package work.

| Item | Source | Scope | Notes |
|---|---|---|---|
| **Modulation v1.1 full feature set** | [`MODULATION_ROUTING_ROADMAP.md`](MODULATION_ROUTING_ROADMAP.md) | XL | Beyond v1.1 Core: full peggy parser surface, all 11 modulators (currently 5 have plates active in UI per overnight Wave 1), true drag-to-route polish, hover wire highlighting refinements, V2.2 profile validation. Target ~2026-05-16. |
| **Modulation v1.2 Creative** | [`MODULATION_ROUTING_ROADMAP.md`](MODULATION_ROUTING_ROADMAP.md) | XL | Modulator chains + macros + LFO shape library + conditionals + `config.*` vars + snapshots/scenes + sidechain + probability/random + blade-level UDFs + response curves. Target ~2026-06-13. |
| **Sound Font Library + Custom Presets + Card Presets** | [`SOUND_FONT_LIBRARY_AND_CUSTOM_PRESETS.md`](SOUND_FONT_LIBRARY_AND_CUSTOM_PRESETS.md) | XL (3 phases) | Phase A: user preset store + save flow + browser UI. Phase B: font library directory picker + scanner + library panel. Phase C: card preset data model + composer + quick-switch + storage budget integration. |
| **New Effects Roadmap Priority 5+** | [`NEW_EFFECTS_ROADMAP.md`](archive/NEW_EFFECTS_ROADMAP.md) | XL ongoing | Priority 1-4 (82 effects) shipped. Priority 5+ nice-to-haves are documented but not scheduled. |
| **Modulation v1.3 Advanced** | [`MODULATION_ROUTING_ROADMAP.md`](MODULATION_ROUTING_ROADMAP.md) | XL | Envelope followers (meyda + AudioWorklet) + step sequencers + `ModulationGraphPanel` + community UDF library + gesture recording. Target ~2026-07-18. |
| **Multi-Blade Workbench** | [`MODULATION_ROUTING_ROADMAP.md`](MODULATION_ROUTING_ROADMAP.md) | XL | Channel-strip UI for dual-blade / saberstaff / crossguard. Target ~2026-08-08. |
| **Preset Cartography sprint** | `CLAUDE.md` upcoming sprints table | L-XL | Parallel-agent preset library expansion: deep-cut Jedi/Sith lanes, Legends/KOTOR/SWTOR, animated series, sequel/Mando/Ahsoka/Acolyte, space-combat games, cross-franchise. Could 4-5× the preset library in one session. |
| ~~**Xenopixel V3 full board support (Phases 1–5A)**~~ | [`XENOPIXEL_IMPLEMENTATION_PLAN.md`](XENOPIXEL_IMPLEMENTATION_PLAN.md) | XL | **✅ Done — landed via [PR #287](https://github.com/kenkoller/KyberStation/pull/287) on 2026-05-07.** Board profiles, emitter rewrite, effect/ignition pickers, board-gated UI, 8 engine styles, 10 ignitions, renderMode, design porter, SD card import, firmware version awareness. +348 tests across 4 packages. |
| **Xenopixel Phase 5B — hardware validation** | [`XENOPIXEL_IMPLEMENTATION_PLAN.md`](XENOPIXEL_IMPLEMENTATION_PLAN.md) | M | Generate test SD card config from KyberStation → flash onto real Xenopixel V3 saber → verify colors/effects/timing match. Requires physical Xenopixel V3 hardware. |
| **Xenopixel Phase 5C — BLE integration (stretch)** | [`XENOPIXEL_IMPLEMENTATION_PLAN.md`](XENOPIXEL_IMPLEMENTATION_PLAN.md) | XL | Push config changes via Bluetooth to Xenopixel saber without SD card removal. Depends on reverse-engineering the Xeno Configurator APK for BLE service UUIDs + characteristic formats. |

## Safari rendering follow-ups (P31 cross-browser sweep, 2026-04-27)

P31 cross-browser walkthrough on 2026-04-27 found two Safari-specific cosmetic regressions vs Brave/Chrome (Chromium). Functionally everything works (incl. graceful "browser not supported" messages on FlashPanel for Safari + Firefox); these are visual bugs only. Mac Safari only — no equivalent issues observed in Chrome on the same machine.

| Issue | Surface | Likely cause | Fix candidate |
|---|---|---|---|
| ~~**Banding artifacts in MiniSaber halo above blade tip**~~ | ~~Gallery cards, Landing hero~~ | ~~Safari WebKit chained-`drop-shadow` precision~~ | **✅ Fixed — [PR #92](https://github.com/kenkoller/KyberStation/pull/92) on 2026-04-27.** `drop-shadow` filter chain swapped for `box-shadow` on the canvas element. |
| **BladeCanvas editor preview "looks different / slightly incorrect"** in Safari vs Brave/Chrome — characterization pending (no screenshot taken). | `/editor` workbench blade preview | Likely the v0.14.0 bloom pipeline (3-mip downsampled bright-pass with `globalCompositeOperation = 'lighter'`) — Safari's compositing of `lighter` over chained mip canvases differs subtly from Chromium's. Or a `filter: blur()` precision issue on the bloom mips. | Inspect side-by-side in Safari + Chrome at 1280×800, characterize the divergence first (color cast? bloom intensity? halo cutoff?), THEN decide whether to gate compositing strategy on UA or accept the difference. |

**Fix priority:** post-launch v0.15.1 patch sprint, not launch-blocking. Brave/Chrome/Edge users see the correct rendering; Safari users see a slight visual regression but everything is functional. Recommended browser is documented as Brave / Chrome / Edge in launch communication per `LAUNCH_PLAN.md`.

## Parking lot — small polish items

Track here when surfaced; promote to a versioned sprint when bundled with related work.

- ~~**1200×630 OG hero image**~~ — **✅ Shipped via [PR #174](https://github.com/kenkoller/KyberStation/pull/174) on 2026-04-30 night.** `apps/web/public/og-hero.png` exists; loaded as the platform OG image so Reddit/Twitter previews render at the right aspect.
- **Real-saber demo GIFs (15-20s)** — `LAUNCH_ASSETS.md` calls these "the single most impactful asset". Ken's hardware shoot. Add to launch-amplification post on Star Wars Day if not at initial launch.
- ~~**`CANONICAL_DEFAULT_CONFIG` drift-sentinel test**~~ — **✅ Done** — `apps/web/tests/canonicalDefaultConfigDrift.test.ts` exists with 3 cases: structural-key match, byte-for-byte equivalence on every shared key, full deep-equality belt-and-braces. Same mirror-drift pattern as `packages/codegen/tests/typeIdentity.test.ts`. `ALLOWED_KEY_DIVERGENCES` array starts empty (steady state).
- **Crystal Vault panel + Re-attunement UI** — design done in `KYBER_CRYSTAL_3D.md`, not built. Source: `CLAUDE.md` v0.12.0 deferred items.
- ~~**Favicon replacement with crystal-themed image**~~ — **✅ Shipped via [PR #188](https://github.com/kenkoller/KyberStation/pull/188) on 2026-04-30 night.**
- **Phone-camera QR scan validation** — confirm Saber Card QRs scan reliably on real phones at typical viewing distances. Source: `CLAUDE.md` v0.12.0 deferred items.
- **`<HiltMesh>` extraction** from `BladeCanvas3D.tsx` (now dead). Source: `CLAUDE.md` v0.12.0 deferred items.
- ~~**Aurebesh font variants beyond Canon**~~ — ✅ Shipped via [PR #93](https://github.com/kenkoller/KyberStation/pull/93) on 2026-04-27. 4-variant picker (Canon / CanonTech / Legends / LegendsTech) in Settings. `lib/aurebesh.ts` variant type + helpers + localStorage persistence.
- ~~**`BladeCanvas3DWrapper` deletion**~~ — ✅ Shipped via [PR #75](https://github.com/kenkoller/KyberStation/pull/75) on 2026-04-27. Orphan file removed alongside dead `CanvasMode` type / `canvasMode` field.
- **Mobile diagnostic-strip segment-set** — Decision 2026-05-01 evening: **ship-as-is (path a)**. The current `MobileStatusBarStrip` (PR #203, Phase 4.2) wraps the desktop `StatusBar` in `mode='scroll'` and inherits all 12 diagnostic segments (PWR · PROFILE · BOARD · CONN · PAGE · LEDS · MOD · STOR · THEME · PRESET · UTC · BUILD). Per `Claude Design Mobile handoff/HANDOFF.md` §Q3 path (b) (BLADE 36" · 144 LED · NEOPIXEL · 3.88A · 41% CHARGE · 4.2V · BT ON · PROFILE 03) needs charge / voltage / BT data sources we haven't wired yet — promote to path (c) hybrid when battery + BT surfaces land (post-v0.17 per `BLUETOOTH_FEASIBILITY.md`). Source: `docs/archive/NEXT_SESSION_HANDOFF.md` 2026-05-01 evening + `Claude Design Mobile handoff/HANDOFF.md` §Q3.

## 2026-04-29 session — what shipped (15 PRs by Claude + 3 by Ken = 18 total)

Marathon session. Closed all user-visible WIP markers, the major Hardware Fidelity Principle gap, completed Phase 4 sidebar A/B (6/6 sections), and burned down most of Ken's pre-launch Tier 1 + Tier 2 shortlist.

### Morning batch (Tier 1 + initial cleanups)

| PR | Title | Status |
|---|---|---|
| [#107](https://github.com/kenkoller/KyberStation/pull/107) | feat(sidebar-ab): Phase 4f — gallery A/B prototype | ✅ Merged |
| [#108](https://github.com/kenkoller/KyberStation/pull/108) | feat(blade-render): Item D — strip count drives blade thickness | ✅ Merged |
| [#109](https://github.com/kenkoller/KyberStation/pull/109) | feat(blade-render): Item E — Triple + Inquisitor topology visuals | ✅ Merged |
| [#110](https://github.com/kenkoller/KyberStation/pull/110) | chore(palette): remove THEME_CAP — surface all 30 themes | ✅ Merged |
| [#111](https://github.com/kenkoller/KyberStation/pull/111) | docs(backlog): mark stale entries shipped + add 2026-04-29 recap | ✅ Merged |
| [#112](https://github.com/kenkoller/KyberStation/pull/112) | test(engine): golden-hash regression tests (33 cases) | ✅ Merged |
| [#113](https://github.com/kenkoller/KyberStation/pull/113) | chore(modulation): remove stale useClickToRoute TODO markers | ✅ Merged |
| [#114](https://github.com/kenkoller/KyberStation/pull/114) | feat(modulation): wire BladeConfig.clashDecay through sampleModulators | ✅ Merged |

### Afternoon batch (Tier 1 + Tier 2 priorities + Hardware Fidelity)

| PR | Title | Status |
|---|---|---|
| [#115](https://github.com/kenkoller/KyberStation/pull/115) | **(Ken)** fix(sound): scan/load directory handle iterator yields tuples | ✅ Merged |
| [#116](https://github.com/kenkoller/KyberStation/pull/116) | **feat(blend): tighten BlendMode to 'normal' (T2.2 Hardware Fidelity)** | ✅ Merged |
| [#117](https://github.com/kenkoller/KyberStation/pull/117) | feat(mgp): compactThumbnail infrastructure for crisp 24x24 picker triggers | ✅ Merged |
| [#118](https://github.com/kenkoller/KyberStation/pull/118) | **(Ken)** fix(audio): tell Brave users about the FSA flag in library warning copy | ✅ Merged |
| [#119](https://github.com/kenkoller/KyberStation/pull/119) | fix(workbench): action-bar effect chips icon-only below 1280px | ✅ Merged |
| [#121](https://github.com/kenkoller/KyberStation/pull/121) | **feat(sidebar-ab): Phase 4f — output multi-step pipeline (6/6 done)** | ✅ Merged |
| [#122](https://github.com/kenkoller/KyberStation/pull/122) | **(Ken)** feat(sound): recognize 12 modern Proffie / Kyberphonic sound categories | ✅ Merged |
| [#123](https://github.com/kenkoller/KyberStation/pull/123) | feat(modulation): wire preon/ignition/retraction progress to sampler | ✅ Merged |
| [#125](https://github.com/kenkoller/KyberStation/pull/125) | feat(mgp): 26 compact 24x24 thumbnails for crisp picker triggers | ✅ Merged |
| ~~#120~~ | superseded by #125 (auto-closed when #117's branch was deleted on merge) | closed |

### Highlights

- **Hardware Fidelity gap closed (PR #116).** The 5-mode `BlendMode` union (`normal | add | multiply | screen | overlay`) tightened to single literal `'normal'`. The codegen never emitted the 4 non-normal modes — they were visualizer-only fakes that misrepresented what users would see on real hardware. Audit-history section added to `docs/HARDWARE_FIDELITY_PRINCIPLE.md`.
- **Phase 4 Sidebar A/B v2 — 6/6 sections complete** (PR #121 shipped the final `output` section with vertical-stepper Column A).
- **All v1.1 modulation sampler TODOs closed** (PR #114 clashDecay + PR #123 preon/ignition/retraction progress).
- **2 user-visible WIP markers closed** (Item D strip-count thickness PR #108 + Item E Triple/Inquisitor topology PR #109).
- **Engine-level golden-hash tests** (PR #112, 33 cases) — ground truth for engine drift; renderer-level tests still TBD per `docs/HARDWARE_FIDELITY_PRINCIPLE.md` audit-history.

### Stuck agents (2026-04-29 late dispatch) — **resolved 2026-04-30**

Both background agents from the late-session push wrote zero commits. Clean writeoff per 2026-04-30 session — worktrees removed, branches deleted:
- `agent-a077c8445fc8384d1` (`feat/marketing-site-v0.15.x`) — no code produced; marketing re-impl remains open in v0.15.x table above
- `agent-af446b7e1bb77edd2` (`feat/saber-gif-sprint-2`) — no code produced; Sprint 2 was already shipped via PR #80 (stale-bit — see v0.15.x table above)

### Stale-backlog audit (carried over from PR #111)

Multiple v0.15.x sprint table items had already shipped at session start (CardTheme tokens, useSharedConfig URL test, Light-theme bloom, Hilt Stage 2, WebUSB store consumers). Backlog refreshed in PR #111. Going forward: ground-truth-check via `git log --grep` + `git grep` before touching any "open" item.

### Ken's pre-launch shortlist — Tier 1 + Tier 2 status delta

8 of 14 ✅ closed, 1 🟡 partial, 5 ⏳ deferred. Of deferred: 2 environmental (Safari hands-on, cross-OS hardware), 2 gated on canvas dep, 1 large architectural (Wave 8). See full table in `CLAUDE.md` "Current State (2026-04-29 late)" entry.

### Recommended next path (updated 2026-04-30)

~~Recover or write off the 2 stuck agents~~ — ✅ done (both written off cleanly)

1. Browser verification of 2026-04-30 session (retraction + save/queue + surprise-me + pause-audio in live preview)
2. Add `canvas` dep + build T2.10 renderer-level golden-hash harness
3. Item K module extraction (now safe with renderer-level coverage)
4. Cut **v0.15.1** patch tag — clean release between architectural sprints
5. Then: Wave 8 button routing (its own focused multi-day session)
6. Then: Item H mobile shell migration (Ken's UX call needed)

See `CLAUDE.md` and `docs/archive/NEXT_SESSION_HANDOFF.md` for the full updated handoff.

## Launch-night progress recap (2026-04-27 evening)

What shipped in the pre-launch sprint (10 PRs in ~5 hours):

| PR | Title | Status |
|---|---|---|
| [#56](https://github.com/kenkoller/KyberStation/pull/56) | docs(gif-sprint): saber GIF roadmap | ✅ Merged |
| [#36](https://github.com/kenkoller/KyberStation/pull/36) | feat(share-card): vertical-saber layout + rounded tip / flush emitter | ✅ Merged |
| [#67](https://github.com/kenkoller/KyberStation/pull/67) | feat(gif-sprint-1): saber GIF infrastructure + idle hum + ignition cycle | ✅ Merged |
| [#68](https://github.com/kenkoller/KyberStation/pull/68) | docs: salvage v0.14.0 left-rail overhaul recap (supersedes #54) | ✅ Merged |
| [#69](https://github.com/kenkoller/KyberStation/pull/69) | feat(launch): SEO infrastructure — robots.txt, sitemap.xml, siteConfig | ✅ Merged |
| [#70](https://github.com/kenkoller/KyberStation/pull/70) | docs(launch): post-launch backlog index + hardware handoff refresh | ✅ Merged |
| [#71](https://github.com/kenkoller/KyberStation/pull/71) | chore(release): stage v0.15.0 — Modulation Routing v1.1 Core | ✅ Merged + tagged |
| [#72](https://github.com/kenkoller/KyberStation/pull/72) | feat(modulation): Wave 7 — Kyber Glyph v2 modulation round-trip | ✅ Merged |
| [#73](https://github.com/kenkoller/KyberStation/pull/73) | docs(launch): launch-prep pack (Saber Card audit + Sidebar IA + marketing copy) | ✅ Merged |
| [#74](https://github.com/kenkoller/KyberStation/pull/74) | fix(launch): correct 700+ → 305+ preset count in LAUNCH_ASSETS | ✅ Merged |
| [#75](https://github.com/kenkoller/KyberStation/pull/75) | chore: dead code cleanup — BladeCanvas3DWrapper + canvasMode | ⏳ CI / merging |

**`v0.15.0` tagged at commit `42b3d2b`** with full release notes. Codename: Modulation Routing v1.1 Core. **Hardware-validated 2026-04-27 evening on 89sabers V3.9 + macOS + Brave** — live `Mix<Scale<SwingSpeed<400>, ...>, ...>` driver confirmed via swing→hue test. No blocking issues; v0.15.1 patch not needed.

## Open follow-ups deferred from tonight

| Item | Why deferred | Where to resume |
|---|---|---|
| ~~Wave 10 — Hardware validation on V3.9~~ | ✅ **Done 2026-04-27 evening** — live driver confirmed on 89sabers V3.9 via swing→hue test | n/a |
| ~~Hilt Library Stage 2 (29 parts + 7 assemblies)~~ | ~~Plan-mode forced agent into plan-only output; extraction is mechanical but takes time~~ | ✅ shipped — [PR #79](https://github.com/kenkoller/KyberStation/pull/79) merged 2026-04-27 |
| ~~`useSharedConfig` URL handler test~~ | ~~Requires adding `@testing-library/react` dep~~ | ✅ shipped — `apps/web/tests/useSharedConfig.test.ts` exists with 8 cases; `@testing-library/react` already in deps |
| Sidebar A/B layout build-out | Design spec done in [`SIDEBAR_AB_LAYOUT_v2_DESIGN.md`](SIDEBAR_AB_LAYOUT_v2_DESIGN.md); first prototype = `blade-style` section | v0.15.x or v0.16.0 sprint |
| Marketing copy ship | Drafts done in [`docs/launch/`](launch/); FILL-IN placeholders for Fett263 contact + YouTuber names | Ken sends manually pre-launch / on launch day |

---

## 2026-04-30 session — what shipped (14 PRs)

Focus: Ken's audio-engine improvements from parallel session + critical bugs from Ken's field testing + v1 launch features.

| PR | Title | Source | Status |
|---|---|---|---|
| [#118](https://github.com/kenkoller/KyberStation/pull/118) | fix(audio): tell Brave users about the FSA flag | Ken | ✅ Merged |
| [#122](https://github.com/kenkoller/KyberStation/pull/122) | feat(sound): recognize 12 modern Proffie sound categories | Ken | ✅ Merged |
| [#124](https://github.com/kenkoller/KyberStation/pull/124) | fix(audio): lift mute state to shared Zustand store | Ken | ✅ Merged |
| [#126](https://github.com/kenkoller/KyberStation/pull/126) | docs(session-archive): 2026-04-29 late session wrap | Claude | ✅ Merged |
| [#127](https://github.com/kenkoller/KyberStation/pull/127) | fix(audio): swap ignition/retraction sound dispatch (ProffieOS convention) | Ken (rebase) | ✅ Merged |
| [#128](https://github.com/kenkoller/KyberStation/pull/128) | fix(audio): broadcast SmoothSwing speed + hot-swap hum on font change | Ken (rebase) | ✅ Merged |
| [#130](https://github.com/kenkoller/KyberStation/pull/130) | fix(audio): suspend AudioContext on global pause | Agent 1C | ✅ Merged |
| [#131](https://github.com/kenkoller/KyberStation/pull/131) | fix(header): standardize buttons to consistent height/radius/focus ring | Agent 1D | ✅ Merged |
| [#132](https://github.com/kenkoller/KyberStation/pull/132) | fix(engine): correct retraction animation progress | Agent 1A | ✅ Merged |
| [#133](https://github.com/kenkoller/KyberStation/pull/133) | fix(blade): alignment drift, pointed tip, emitter glow | Agent 1B | ✅ Merged |
| [#134](https://github.com/kenkoller/KyberStation/pull/134) | feat(presets): v1 save state — save, load, delete user presets | Agent 4A | ✅ Merged |
| [#135](https://github.com/kenkoller/KyberStation/pull/135) | feat(randomizer): extend Surprise Me to full catalogs + modulation | Agent 3C | ✅ Merged |
| [#136](https://github.com/kenkoller/KyberStation/pull/136) | feat(queue): one-click Add to Queue action bar button | Agent 4B | ✅ Merged |
| [#137](https://github.com/kenkoller/KyberStation/pull/137) | fix(wizard): audit polish — stale defaults, a11y, tests | Agent 3B | ✅ Merged |

### Critical bugs fixed (Ken's field notes)

| Bug | Fix | PR |
|---|---|---|
| Retraction animation appeared as ignition | FadeoutRetraction + ImplodeRetraction had inverted progress (double-inversion with engine's 1→0 convention) | #132 |
| Pixel strip / analysis rail width misaligned | `BladeCanvas` switched from stale piecewise ternary to `inferBladeInches()` from shared `bladeLengths.ts` | #133 |
| Blade tip too pointed | Removed `tipExtension = radius * 0.15` in BladeCanvas + headless renderer | #133 |
| Emitter glow visible when blade is OFF | Gated bore glow on `extendProgress > 0.05` | #133 |
| Pause didn't pause audio | `useAudioEngine` now watches `isPaused` from uiStore → `ctx.suspend()`/`ctx.resume()` | #130 |
| Header buttons inconsistent | Extracted `<HeaderButton>` primitive, normalized 5 buttons to h-7/rounded-interactive/focus-visible ring | #131 |
| Wizard stale defaults + a11y | Fixed 132→144 LED default, `aria-pressed`/`aria-label` on color + vibe buttons, +7 tests | #137 |
| Surprise Me didn't use new features | Randomizer now picks from full 18-ignition + 12-retraction catalogs, generates 1-2 modulation bindings | #135 |

### v1 launch features shipped

- **Save-state v1** (PR #134): `⭐ Save` button in action bar + "My Presets" section in gallery sidebar with click-to-load, delete, color swatches, persistence via `userPresetStore` + IndexedDB
- **Add-to-queue v1** (PR #136): `📌 Queue` button in action bar; one-click adds current config to active saber profile's card queue with auto-generated name + toast
- **Audio engine improvements** (Ken's PRs #118, #122, #124, #127, #128): shared mute store, SmoothSwing speed broadcasting, hum hot-swap on font change, ProffieOS in/out convention fix, modern sound category recognition, Brave FSA flag warning

### Test deltas

| Package | Pre-session | Post-session | Δ |
|---|---:|---:|---:|
| web | 1327 | 1822 | +495 |
| engine | 753 | 796 | +43 |
| sound | 43 | 62 | +19 |
| codegen | 1859 | 1859 | 0 |
| **Total** | **4289** | **4846** | **+557** |

---

## How to use this file

1. **Looking for what to do next?** Sort by target version + scope. v0.15.x items are smaller and bundle well into 1-2 day sessions; v0.16.0 items want a multi-day commitment.
2. **Adding a new deferred item?** If it has a dedicated doc, link to it. If it's a small TODO without a home, list it under "Code-level TODOs sweep" in the v0.15.x section.
3. **Promoting/demoting between versions?** Move the row, leave a comment in the linked source doc explaining why if non-obvious.
4. **An item shipped?** Delete the row. Don't leave ✅ rows — git history captures completion; this file is for the open queue.
