# Hilts: how they are made and drawn

For whoever adds a part or a hilt. The code is in `apps/web/lib/hilts/`, the drawing in `apps/web/components/hilt/HiltRenderer.tsx`.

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

`tube` is straight, `taper` a cone, `bead` bulges out, `cove` in, `groove` is a thin deep line, `cut` a tube with a pattern (ribs, knurling, slots, a strap …).

## Rules

- **Ids never change.** Saved hilts, sabers and share links use them. `tests/hiltCatalog.test.ts` lists every id that shipped.
- A part meets its neighbors at the width it says: `narrow` 24 units, `standard` 30, `wide` 36. Two that differ get an adapter by themselves.
- Mark the sections that may get longer with `grow: true`, usually the middle of a grip. The length slider stretches those; the rest keeps its shape.
- Name a part after what you see, not after a character: "Flared, long slots".
- Real sizes: a hilt is 9 to 13 inches long, its emitter 1.2 to 1.6 inches wide. `hiltSize()` gives them, to draw a blade on the same scale.

## Adding

- A part: add it to the list in `parts/`. The builder offers it at once.
- A hilt: add a line to `assemblies.ts`. The pickers offer it at once.
- A finish: `finishes.ts`. A finish is a color and a `sheen`, the curve of light and dark from one side to the other.

## Drawing

`draw.ts` turns a hilt into a few paths and gradients. A gallery shows many hilts at once, so it uses no SVG filters, puts shapes with the same paint into one path, leaves out detail smaller than a pixel, and keeps each drawing for as long as its design object lives. Pass the same object while a hilt doesn't change.

The light comes from the left of an upright hilt, which is the top of one that lies down.

**Crystal chamber:** `crystalLight` is what the chamber's LEDs show. To change it many times a second, set `--hilt-crystal` (a color) and `--hilt-crystal-level` (0 to 1) on the svg instead of rendering again.

## Looking at a hilt from the app

`lib/hilts/choices.ts`: `useHiltChoices()` gives the groups for a picker, `useHilt(id)` and `resolveHilt(id)` give what HiltRenderer needs, for built-in hilts and the user's own. The user's own live in `stores/ownHiltStore.ts` with ids that start with `mine-`.
