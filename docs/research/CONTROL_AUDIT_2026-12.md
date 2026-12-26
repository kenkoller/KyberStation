# Control audit, December 2026

Which controls of the Simple and the Advanced editor reach the preview, which reach the saber, and what was done about
the ones that didn't. Done on `feat/page-audit`, from `feat/release-0.24` at `8bc864d`. References are to
ProffieOS 7.12 and to the files as they were after the fixes.

**How it was checked.** Each control was followed from its page to the files a person takes away: the blade style,
`config.h`, `presets.ini`, the files in a font's folder, the Xenopixel files. For blade settings, a script also changed
one setting at a time and compared the generated code. `apps/web/tests/deadControls.test.ts` repeats that check on every
test run: it finds every setting the pages write, and fails until each one changes the code, is named as travelling
another way, or is on the list `PREVIEW_ONLY_SETTINGS` (`apps/web/lib/deliverability.ts`), which the export shows to
the user.

"View" in the saber column means the control is honestly about the editor, not about the saber. None of this has been
tried on a real saber yet.

Not covered, because it was fixed just before: Layers, Reactions, the prop file picker, Routing and the 21 Advanced
sliders. Also not covered: the "phone as a hilt" mode, which is newer than this audit.

## Was dead or wrong, works now

| Control | What it claims | Preview | Saber | Evidence | Action |
|---|---|---|---|---|---|
| Image Scroll (since 2026-12-25 replaced by Words in the Air, `packages/codegen/src/air/`): picture, speed, direction, repeat | Shows a picture along the blade | yes | was a plain gradient, now yes | `packages/codegen/src/imageScroll.ts:47`, `ASTBuilder.ts:542` | Real: 24 columns of 16 colors, about 20 KB of firmware. A design without a picture exports as before. |
| Blade Painter | Colors where you paint them | yes | yes once edited; the start picture was not what the saber showed | `BladePainter.tsx`, `ASTBuilder.ts:546` | The page now starts with what the saber shows. |
| Timeline: duration, strength, easing | Events with a length and a strength | was ignored | no, by nature | `TimelinePanel.tsx:351`, `hooks/useBladeControls.ts` | Duration and clash strength work, also on phones. Easing meant nothing and is gone. Labeled preview only. |
| Queue, and the preset list of a saber | "Used for code generation and SD card export" | n/a | card yes, `config.h` page no | `CodeOutput.tsx:255`, `lib/saberPaths.ts:286` | The page now shows the whole `config.h` for the list, with a switch for only the open design. |
| Copy Presets to another saber | Copies presets | n/a | no: it read a list nothing fills | `SaberProfileManager.tsx:1081`, `stores/saberProfileStore.ts` | Copies between the lists the exports use. |
| Number of presets in the saber menu, "Mapped" fonts | Counts | always 0 | n/a | `SaberProfileSwitcher.tsx:4`, `SaberProfileManager.tsx:503` | Count the real list. |
| Blade length and LED count | "Match your saber" | in part, see the next row | no: `config.h` always had the maker's number | `lib/chassisConfig.ts:87`, `HardwarePanel.tsx:353` | Saved with the saber and written to `config.h`. The page shows the number that is exported and can go back to the maker's. |
| The same two controls, in the preview | A longer or shorter blade | the number of LEDs never changed; a new design said 144 and drew 132 | see above | `stores/bladeStore.ts` (`withLedCount`), `hooks/useBladeEngine.ts` | The preview has the design's number. Shapes with several blades keep their layout. The engine now also follows a new shape with as many LEDs as the old one (Crossguard and Accent both have 144). |
| Volume | Loudness of the saber | n/a | no | `output/SaberVolume.tsx:37`, `lib/chassisConfig.ts:74` | Saved with the saber, written as `VOLUME`. |
| Swing settings of a saber profile | Sensitivity and so on | no | no | `audio/SwingTuning.tsx`, `lib/fontFolderFiles.ts` | Replaced by "Swing and hum" on the Audio page, which writes `smoothsw.ini` and `config.ini`. |
| Screen pictures (OLED editor) | Pictures for a screen in the hilt | drawing only | no: inverted, wrong names, lost when leaving, not exported | `OLEDEditor.tsx:399`, `lib/screenImages.ts:9`, ProffieOS `display/ssd1306.h:728-752` | Rewritten and real, for 128 by 32 screens. `ENABLE_SSD1306` goes into `config.h`. |
| Effect comparison ("Side by side" on Combat Effects) | Every effect of the design next to each other | a sketch with the engine's own effects, without the chosen looks | view | `lib/blade/effectStrip.ts`, `EffectComparisonPanel.tsx` | Drawn by the exported code, with looks, reactions and the phase being edited. Only strips on screen are drawn, and only the one in use plays, unless you press Play all. A click opens the effect. |
| Phone: Tempo and Depth sliders | Looked like sliders | no | no: placeholders | `layout/mobile/QuickControls.tsx` | Now the first two settings of the blade style. |
| Ignition and retraction easing | How the blade gets going | yes | no, now yes | `packages/codegen/src/pace.ts`, ProffieOS `transitions/base.h` | Now called Pace, with seven plain names. "Starts slow" and "Starts fast" are exact, "Slow at both ends" is within 3 %, a bounce moves the edge of the light. Ignitions of several parts say that they have their own pace. Designs with the old names keep their shape. |
| Custom Curve, both directions | A curve you draw | a mask that bent the place, not the time | a plain wipe, now yes | same file | A wipe at the pace of the curve, within 5 %. Steep curves use eight short steps. |

## Works on the saber

| Control | Preview | Saber | Evidence |
|---|---|---|---|
| Colors, style, every slider of a style, shimmer, ignition and retraction type and time | yes | yes | `tests/deadControls.test.ts` tries each one |
| Gradient mixer: stops, blend | yes | yes | `ASTBuilder.ts:186` |
| Preon: on, color, time | yes | yes | `ASTBuilder.ts:878` |
| Second ignition by angle (dual mode), with its angle | yes | yes | `ASTBuilder.ts:1184`, `:1205` |
| Place and size of a lockup and a blast, unstable clash | yes | yes | `ASTBuilder.ts:943`, `:980`, `:998` |
| Direction of the color waves | yes | yes, while Color Dynamics' waves are above 0 | same test |
| Randomizer, Surprise me | yes | yes | Only sets fields above. It also stores `clashDecay`, which only the old Routing math read; harmless. |
| Simple editor: looks, colors, ignitions, speeds, swing reactions | yes | yes | `tests/simpleEditor.test.tsx` |
| Template page, C++ import | yes | yes, the code is exported as it is | `template-tree/`, other agent's area |
| Prop file and its switches | n/a | yes | `lib/propFiles.ts`, `tests/propFiles.test.ts` |
| Tap sensitivity | n/a | yes | `output/TapSensitivity.tsx:20` |
| Sound font of a preset | yes | yes, as a folder name | `lib/fontNames.ts` |
| Deck editor: order, names, fonts, use design | n/a | yes: `presets.ini` and `presets.tmp`, with a backup first | `DeckEditor.tsx:151`, `lib/runtimeDeck.ts` |
| Color Boost | no | yes, SD card presets | `CardWriter.tsx` |
| Xenopixel: blade effect, ignition, blaster, force, motion, global settings, LED number | the nearest look | yes, all 8 effects and 12 ignitions keep their number | `lib/zipExporter.ts:504`, `:527` |
| Board picker | which preview and which files | decides the kind of export | `HardwarePanel.tsx:211` |

## Preview only, and labeled so

| Control | Why it can't or doesn't reach the saber | Evidence |
|---|---|---|
| Audio: equalizer, effects, effect sets, sequencer | A saber plays the sound files as they are. The tabs say "(preview)". | `audio/audioCatalog.ts:155` |
| Motion simulation, auto swing, auto duel | It stands in for your hands. | `MotionSimPanel.tsx:145` |
| Shape (staff, crossguard and so on) | The blades in `config.h` come from the chassis profile. | `HardwarePanel.tsx:211` |
| Strips, brightness, battery | Glow and power estimate. Brightness had a wrong ProffieOS name next to it; removed. | `HardwarePanel.tsx:432`, `:566` |
| The moving screen above the picture editor (`OLEDPreview`) | An invented screen with meters and a moving blade. ProffieOS shows a name and pictures. | `OLEDPreview.tsx:525` |
| Color variants in the bar above the blade | Plays the saber's color change button. The choice is not saved. | `VariantCycler.tsx` |

Honest view settings, nothing to do: themes, everything in Settings, pause, time scale, reduced bloom and motion, hilt
and blade diameter in the view, state grid, graphs, fullscreen, blade look, saber card and crystal (pictures to share),
notes and description of a saber, the command palette (every entry was followed to the function it calls).

## Settled in the branches merged alongside

| Control | What happened |
|---|---|
| Clash location, clash intensity, blast count, blast spread, stab depth | Removed. Effects have looks with their own sliders now, and those reach the saber (`packages/codegen/src/effectLooks.ts`). |
| Gesture Controls, Routing tab, with the Shtok and Caiwyn props | Rewritten from the prop files themselves (`propFileProfiles.ts`). |
| Loose blade tip in the 3D view | Fixed. |

## Still preview only

Nothing at the moment, apart from the table "Preview only, and labeled so". `PREVIEW_ONLY_SETTINGS` is empty.

## Suggested for removal (the owner decides)

Nothing was removed.

1. **`OLEDPreview`** (Output, Small screen). It shows a screen no ProffieOS saber has. The picture editor below it does
   the real job.
2. **Files nothing opens any more:** `PresetGallery` (with `GalleryMarquee`), `PresetBrowser`, `CanvasToolbar`,
   `StorageBudgetPanel`, `EasingCurvePreview`.
3. **The old single-column pages** behind `useABLayout`, which no control can switch off any more: `StylePanel`,
   `EffectPanel`, `IgnitionRetractionPanel`, `ColorPanel`, `OutputPanel`, `AudioPanel`, and `PresetListPanel` with
   `presetListStore`. Every fix has to be made twice as long as they exist. A browser that
   stored the old setting would still get them.
4. **`BladeConfig` fields without a control or code:** `stutter*`, `glitch*`, `spark*`, `shatter*`, `wipeSoftness`,
   `hiltId`, `customLedCount`, `clashDecay`.

## Open

- **A plain Proffieboard V2** has no chassis profile (Sabertrio is the only V2 we know). Its owner pastes a `config.h`.
  A board that contradicts the chosen chassis is now said at the choice (saber list, wizard, Hardware, Saber Profiles)
  and holds back the `config.h` until it is settled (`lib/boardMatch.ts`). The code page puts the warning on top of the
  file.
- **Screens of 128 by 64:** ProffieOS needs other display code than `ENABLE_SSD1306`; the page says so.
- **`ProffieOSSlashAccelerationThreshold`:** ProffieOS 7.12 reads names of up to 32 characters from a file and this one
  has 35, so it can never be set there (`common/config_file.h`). We leave it out. Worth reporting upstream.
- **Fonts with `lswing` and `hswing`:** their swing settings live in `font_config.txt`, which we don't write.
- **On a real saber:** the swing files, the screen pictures, `VOLUME`, a changed LED count and Image Scroll.
