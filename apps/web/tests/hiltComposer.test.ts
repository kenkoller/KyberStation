import { describe, expect, it } from 'vitest';
import { LENGTH_LIMITS, UNITS_PER_INCH, composeHilt, getAssembly, getPart, hiltSize, naturalLength } from '@/lib/hilts';
import type { HiltDesign } from '@/lib/hilts';

const design = (...ids: string[]): HiltDesign => ({ parts: ids.map((partId) => ({ partId })) });
const kinds = (d: HiltDesign) => composeHilt(d)!.placements.map((p) => p.part.type);

describe('composeHilt', () => {
  it('puts the parts on top of each other, without gaps', () => {
    const { placements, totalHeight } = composeHilt(design('flat-top', 'plain-switch', 'plain-pommel'))!;
    let y = 0;
    for (const p of placements) {
      expect(p.y).toBeCloseTo(y);
      y += p.part.height;
    }
    expect(totalHeight).toBeCloseTo(y);
  });

  it('leaves out parts that are gone, and gives nothing when none are left', () => {
    expect(kinds(design('flat-top', 'not-a-part', 'plain-pommel'))).toEqual(['emitter', 'pommel']);
    expect(composeHilt(design('not-a-part'))).toBeNull();
    expect(composeHilt({ parts: [] })).toBeNull();
  });

  it('puts an adapter between parts of different width, with both widths on it', () => {
    const mixed = composeHilt(design('flat-top', 'sage-switch', 'plain-grip', 'plain-pommel'))!;
    expect(mixed.placements.map((p) => p.part.type)).toEqual(['emitter', 'adapter', 'switch', 'adapter', 'grip', 'pommel']);
    for (const [i, p] of mixed.placements.entries()) {
      const next = mixed.placements[i + 1];
      if (next) expect(p.part.bottom).toBe(next.part.top);
    }
  });

  it('makes the grip longer or shorter and leaves the other parts alone', () => {
    const base = getAssembly('graflex')!;
    const long = composeHilt({ ...base, length: 12 })!;
    expect(long.totalHeight / UNITS_PER_INCH).toBeCloseTo(12);
    const of = (id: string) => long.placements.find((p) => p.part.id === id)!.part.height;
    expect(of('graflex-emitter')).toBeCloseTo(getPart('graflex-emitter')!.height);
    expect(of('t-tracks-grip')).toBeGreaterThan(getPart('t-tracks-grip')!.height);
  });

  it('keeps to the lengths real hilts have, also without a grip', () => {
    for (const parts of [design('flat-top', 'plain-pommel'), getAssembly('zabrak-staff')!]) {
      expect(composeHilt({ ...parts, length: 99 })!.totalHeight / UNITS_PER_INCH).toBeCloseTo(LENGTH_LIMITS.max);
      expect(composeHilt({ ...parts, length: 1 })!.totalHeight / UNITS_PER_INCH).toBeCloseTo(LENGTH_LIMITS.min);
    }
    expect(naturalLength(design('flat-top', 'plain-pommel'))).toBeLessThan(4);
  });

  it('keeps buttons and windows on their part when it changes size', () => {
    const { placements } = composeHilt({ ...design('flat-top', 'covertec-grip', 'plain-pommel'), length: 13 })!;
    const grip = placements[1]!.part;
    const before = getPart('covertec-grip')!;
    // The knob sits on the plain part below the ribs; only the ribs grow.
    expect(grip.height - grip.fittings[0]!.at).toBeCloseTo(before.height - before.fittings[0]!.at);
  });
});

it('keeps a pipe on its grip, and prongs as long as they are, when the hilt gets longer', () => {
  const { placements } = composeHilt({ ...design('crown-emitter', 'piped-grip', 'plain-pommel'), length: 13 })!;
  const [crown, grip] = [placements[0]!.part, placements[1]!.part];
  const before = getPart('piped-grip')!;
  expect(grip.height).toBeGreaterThan(before.height + 10);
  for (const [i, f] of grip.fittings.entries()) {
    const was = before.fittings[i]!;
    if (f.kind !== 'pipe' || was.kind !== 'pipe') throw new Error(f.kind);
    expect(f.h).toBeGreaterThan(was.h + 10);
    // Still starts and ends between the plain tubes.
    expect(f.at).toBeGreaterThan(6);
    expect(f.at + f.h).toBeLessThan(grip.height - 6);
  }
  expect(crown.fittings).toEqual(getPart('crown-emitter')!.fittings);
});

it('hiltSize follows the width that was asked for', () => {
  const base = getAssembly('classic')!;
  const wide = hiltSize({ ...base, width: 1.5 })!;
  expect(wide.emitter / hiltSize(base)!.emitter).toBeCloseTo(1.5 / 1.25);
  expect(hiltSize(getAssembly('kylo')!)!.guard).toEqual({ at: expect.closeTo(2.85, 1), reach: 2 });
  expect(hiltSize({ parts: [] })).toBeNull();
});
