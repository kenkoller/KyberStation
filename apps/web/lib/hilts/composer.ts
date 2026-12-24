/**
 * Puts the parts of a hilt on top of each other: adds an adapter where two
 * don't fit, and makes the hilt as long and wide as asked.
 */

import { PART_CATALOG } from './catalog';
import { groove, part as makePart, taper, tube } from './shape';
import { INTERFACE_DIAMETER_UNITS, UNITS_PER_INCH, type ComposedHilt, type HiltDesign, type HiltPart, type HiltSize, type InterfaceDiameter, type PartPlacement } from './types';

/** What real hilts come in, in inches. */
export const LENGTH_LIMITS = { min: 9, max: 13 };
export const WIDTH_LIMITS = { min: 1, max: 1.6 };

/** A grip can lose this much of its length before the other parts shrink too. */
const SHORTEST_GRIP = 0.35;

const clamp = (v: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, v));
const radius = (d: InterfaceDiameter) => INTERFACE_DIAMETER_UNITS[d] / 2;

/** A short cone between a wide part and a narrow one, with a lip on the wide side. */
function adapter(from: InterfaceDiameter, to: InterfaceDiameter): HiltPart {
  const [a, b] = [radius(from), radius(to)];
  const cone = taper(5, a, b);
  return makePart('adapter', `adapter-${from}-${to}`, 'Adapter', [from, to],
    a > b ? [tube(2.6, a), cone, groove(b - 1.4)] : [groove(a - 1.4), cone, tube(2.6, b)]);
}

/** The part with its sections longer or shorter, and its fittings moved along. */
function resized(p: HiltPart, growing: number, all: number): HiltPart {
  if (growing === 1 && all === 1) return p;
  const sections = p.sections.map((s) => ({ ...s, h: s.h * all * (s.grow ? growing : 1) }));
  const place = (at: number) => {
    let [before, after] = [0, 0];
    for (const [i, s] of p.sections.entries()) {
      const now = sections[i]!;
      if (at <= before + s.h) return after + ((at - before) / s.h) * now.h;
      before += s.h;
      after += now.h;
    }
    return after;
  };
  // What lies along the hilt gets as long as the stretch it is on.
  const fittings = p.fittings.map((f) => ({
    ...f, at: place(f.at), ...((f.kind === 'pipe' || f.kind === 'chain' || f.kind === 'claws') && { h: place(f.at + f.h) - place(f.at) }),
  }));
  return { ...p, sections, fittings, height: sections.reduce((sum, s) => sum + s.h, 0) };
}

/** Parts that are no longer in the catalog are left out. Null when none are left. */
export function composeHilt(design: HiltDesign, catalog: Record<string, HiltPart> = PART_CATALOG): ComposedHilt | null {
  const chosen: PartPlacement[] = [];
  for (const { partId, finish, accentColor } of design.parts) {
    const part = catalog[partId];
    if (!part) continue;
    const last = chosen[chosen.length - 1];
    if (last && last.part.bottom !== part.top) {
      chosen.push({ part: adapter(last.part.bottom, part.top), finish: last.finish, accentColor: last.accentColor, y: 0 });
    }
    chosen.push({ part, finish, accentColor, y: 0 });
  }
  if (chosen.length === 0) return null;

  const natural = chosen.reduce((sum, p) => sum + p.part.height, 0);
  let growing = 1;
  let all = 1;
  if (design.length !== undefined) {
    const wanted = clamp(design.length, LENGTH_LIMITS) * UNITS_PER_INCH;
    const grip = chosen.flatMap((p) => p.part.sections).reduce((sum, s) => sum + (s.grow ? s.h : 0), 0);
    if (grip > 0) growing = Math.max(SHORTEST_GRIP, 1 + (wanted - natural) / grip);
    all = wanted / (natural + grip * (growing - 1));
  }

  let y = 0;
  const placements = chosen.map((p) => {
    const part = resized(p.part, growing, all);
    const placed = { ...p, part, y };
    y += part.height;
    return placed;
  });

  return {
    placements,
    totalHeight: y,
    widthFactor: design.width === undefined ? 1 : clamp(design.width, WIDTH_LIMITS) / naturalWidth(design, catalog),
  };
}

/** Width of the grip when nobody asks for another one, in inches. */
export function naturalWidth(design: HiltDesign, catalog: Record<string, HiltPart> = PART_CATALOG): number {
  const parts = design.parts.flatMap((p) => catalog[p.partId] ?? []);
  const grip = parts.find((p) => p.type === 'grip') ?? parts[0];
  return grip ? INTERFACE_DIAMETER_UNITS[grip.top] / UNITS_PER_INCH : 1.25;
}

/** Length of the parts as they come, in inches. */
export const naturalLength = (design: HiltDesign): number =>
  (composeHilt({ ...design, length: undefined })?.totalHeight ?? 0) / UNITS_PER_INCH;

/** How far from the top the blade opening counts. */
const OPENING = 6;

export function emitterWidth(hilt: ComposedHilt): number {
  let y = 0;
  let widest = 0;
  const end = hilt.placements[0]?.part;
  for (const s of end?.sections ?? []) {
    if (y < OPENING) widest = Math.max(widest, s.r, s.r2 ?? 0);
    y += s.h;
  }
  // Prongs stand round the opening.
  for (const f of end?.fittings ?? []) if (f.kind === 'claws' && f.at < OPENING) widest += f.out;
  return (2 * widest * hilt.widthFactor) / UNITS_PER_INCH;
}

/** Where the side arms of a crossguard sit, in inches. */
export function guardOf(hilt: ComposedHilt): HiltSize['guard'] {
  for (const { part, y } of hilt.placements) {
    for (const f of part.fittings) {
      if (f.kind === 'guard') return { at: (y + f.at) / UNITS_PER_INCH, reach: (f.reach * hilt.widthFactor) / UNITS_PER_INCH };
    }
  }
  return undefined;
}
