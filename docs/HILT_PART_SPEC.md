# Hilts: how they are made and drawn

For whoever adds a part or a hilt. The code is in `apps/web/lib/hilts/`, the flat drawing in `apps/web/components/hilt/HiltRenderer.tsx`, the 3D one in `apps/web/components/editor/blade3d/HiltGeometry3D.ts`.

A hilt is a picture. Nothing of it is exported to a saber.

## The model

- A **hilt** is a list of parts from the blade down: an emitter first, a pommel (or a second emitter) last, anything between.
- A **part** is a list of **sections** turned on a lathe, with **fittings** (buttons, boxes, screws, windows) on top.
- A section says how long it is (`h`), half its width (`r`), and what it is made of (`on`): `body` takes the finish, `accent` and `wrap` take the colors chosen for the hilt, `bright` is always steel, `dark` always black. Never write a metal's color in a part.
- **24 units are one inch.** A usual hilt is 1.25 inches wide, so `r` is 15.

`shape.ts` has the words to write a part in:

```ts
part('emitter', 'flat-top', 'Flat top with a steel rim', 'standard', [
  tube(6, 16.4, { on: 'bright' }), groove(14), tube(5, 15.6), groove(14),
  tube(18, 15), bead(3.4, 16, { on: 'accent' }), tube(12, 15),
]),
```

`tube` is straight, `taper` a cone, `bead` bulges out, `cove` in, `groove` is a thin deep line, `cut` a tube with a pattern.

**Cuts**, by what they are (all their settings are in `types.ts`):

- *Lines around*: `ribs`, `rings`, `stack` (leather washers), `zigzag`.
- *Lines along*: `flutes`, `tracks`, `spiral`, `facets` (flat sides, `count: 6` for a hex).
- *Through the wall*: `slots` (can lean, can show a `core`), `holes`, `bars` (only bars, with a core behind them), `slant` (an end cut off at an angle).
- *Surface*: `knurl`, `studs`, `strap`, `cross` (a strap wound both ways), `wood`, `carbon`.

**Fittings** sit at a height `at` and mostly at an `angle` around the hilt, with 0 at the front: buttons, boxes, screws, windows, a `toggle`, a `dial`, a `screen`, a row of `lights`, `fins`, `claws`, a `pipe`, a `chain`, the arms of a `guard`.

A second blade comes out of a last section with `open: true`.

## Rules

- **Ids never change.** Saved hilts, sabers and share links use them. `tests/hiltCatalog.test.ts` lists every id that shipped.
- A part meets its neighbors at the width it says: `narrow` 24 units, `standard` 30, `wide` 36. Two that differ get an adapter by themselves.
- Mark the sections that may get longer with `grow: true`, usually the middle of a grip. The length slider stretches those; the rest keeps its shape.
- Put a part in a `family(…)`, the heading it gets in the builder. Up to nine parts under one heading stay easy to scan.
- Name a part after what you see, not after a character: "Flared, long slots".
- Real sizes: a hilt is 9 to 13 inches long, its emitter 1.2 to 1.6 inches wide. `hiltSize()` gives them, to draw a blade on the same scale.

## Adding

- A part: add it to a family in `parts/`. The builder offers it at once.
- A cut or a fitting: add it to `types.ts`, then draw it in `draw.ts` **and** build it in `HiltGeometry3D.ts`. Numbers both need, such as how deep a groove is or where a claw bends, go into `forms.ts`, so the two can't drift apart.
- A hilt: add a line to `assemblies.ts`. The pickers offer it at once.
- A finish: `finishes.ts`. A finish is a color and a `sheen`, the curve of light and dark from one side to the other.

## The usual hilt

`USUAL_SABER.hilt` in `lib/blade/previewSaber.ts` is what someone sees who never picked a hilt: Meridian. It is not written into saved settings, so a new usual hilt reaches everybody who never picked one. Until 0.25 it was Minimal, and saved along with every other choice. A saved Minimal therefore stays.

## Looking at your work

```
node scripts/hilt-sheet.mjs out.webp hilts          # every hilt
node scripts/hilt-sheet.mjs out.webp emitter grip   # every part of a type
```

draws each one flat and in 3D ([Meridian](images/hilts/meridian.webp), [parts added in 0.26](images/hilts/new-parts.webp), [hilts](images/hilts/new-hilts.webp)), from the same side and in the same size. The two should show the same. `TURN=40 TILT=20 ONLY=3d` turns them, `SIZES=150,45` adds the sizes of the editor and the gallery.

## Drawing

`draw.ts` turns a hilt into a few paths and gradients. A gallery shows many hilts at once, so it uses no SVG filters, puts shapes with the same paint into one path, leaves out detail smaller than a pixel, and keeps each drawing for as long as its design object lives. Pass the same object while a hilt doesn't change.

The light comes from the left of an upright hilt, which is the top of one that lies down.

## In 3D

`buildHilt3D(design)` gives one mesh per material, so a hilt is a handful of draw calls. What you can feel is real shape: ribs, slots, holes, flats, claws. What is too fine for that is a small pattern made in code (`hiltPatterns.ts`), used as a bump map: knurling, leather, brushed and worn metal, carbon, wood. There are no picture files.

- It has to run on a phone. `tests/blade3d/hiltGeometry3D.test.ts` keeps every hilt under 40,000 triangles and 12 materials.
- `hiltMaterials(solids)` makes the materials. Call `dispose()` on it, and on each geometry, when the hilt goes. What a pattern looks like is worked out once and kept.
- `HiltStage.ts` is the small scene of the Hilt page. It draws only when something changed.

**Crystal chamber:** `crystalLight` is what the chamber's LEDs show. To change it many times a second, set `--hilt-crystal` (a color) and `--hilt-crystal-level` (0 to 1) on the svg instead of rendering again.

## Looking at a hilt from the app

`lib/hilts/choices.ts`: `useHiltChoices()` gives the groups for a picker, `useHilt(id)` and `resolveHilt(id)` give what HiltRenderer needs, for built-in hilts and the user's own. The user's own live in `stores/ownHiltStore.ts` with ids that start with `mine-`.
