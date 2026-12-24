import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BladeLight, lightAt, showLight, tipEdges, tipLength, tubeLight, type BladeLook } from '@/lib/blade/light';
import { COVER_COLORS, coverShape, FLAT_COVERS, FLAT_OUTLINES, flatEdges, pickCover, USUAL_FLAT, type CoverId, type FlatBlade } from '@/lib/blade/flatBlade';
import { BLADE_TIPS, tubeReach } from '@/lib/blade/previewSaber';
import { drawShell } from '@/lib/blade/shell';
import { GRAPHICS } from '@/stores/accessibilityStore';
import { ledBufferFrom } from '@/lib/blade/ledBuffer';
import { createTestCanvas, installCanvasGlobals } from './rendererGoldenHash/setup';

const W = 400;
const H = 120;

function draw(leds: Uint8Array, look: BladeLook, extra = {}) {
  const canvas = createTestCanvas(W, H);
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const result = new BladeLight().draw(ctx, ledBufferFrom(leds), {
    look, startX: 50, length: 300, centerY: 60, radius: 8, width: W, height: H, ...extra,
  });
  const at = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3);
  return { result, at };
}

const strip = (count: number, color: (i: number) => number[]) =>
  Uint8Array.from(Array.from({ length: count }, (_, i) => color(i)).flat());

describe('blade light', () => {
  let restore: () => void;
  beforeAll(() => { restore = installCanvasGlobals(); });
  afterAll(() => restore());

  it('keeps the hue however bright a color gets', () => {
    // Clipping used to turn orange yellow: green must stay well below red.
    for (const gain of [0.5, 1, 1.5]) {
      const [r, g, b] = showLight('eye', gain, gain * 0.1, 0);
      expect(r).toBeGreaterThan(g * 1.8);
      expect(g).toBeGreaterThanOrEqual(b);
    }
  });

  it('is colored to the eye and white on camera', () => {
    const middle = (look: BladeLook) => {
      const l = tubeLight(look, 0);
      return showLight(look, 0, 0, l);
    };
    expect(middle('camera')[0]).toBeGreaterThan(240);
    expect(middle('eye')[0]).toBeLessThan(150);
    expect(middle('eye')[2]).toBeGreaterThan(240);
  });

  it.each(['eye', 'camera'] as const)('%s: lights only the LEDs that are lit', (look) => {
    const { at } = draw(strip(100, (i) => (i < 50 ? [255, 0, 0] : [0, 0, 0])), look);
    expect(at(100, 60)[0]).toBeGreaterThan(200);
    // Past the lit half there is only halo, never tube.
    expect(at(300, 60)[0]).toBeLessThan(60);
  });

  it('has a glow without a visible end: always weaker further out, never cut off', () => {
    const { at } = draw(strip(100, () => [30, 60, 255]), 'eye');
    const across = Array.from({ length: 50 }, (_, i) => at(200, 60 + 9 + i)[2]!);
    for (let i = 1; i < across.length; i++) expect(across[i]!).toBeLessThanOrEqual(across[i - 1]!);
    // No step big enough to see, right up to the edge of the canvas.
    for (let i = 4; i < across.length; i++) expect(across[i - 1]! - across[i]!).toBeLessThan(26);
    expect(across.at(-1)).toBeGreaterThan(0);
  });

  it.each(BLADE_TIPS.map((t) => t.id))('a %s tip ends where the blade ends', (tip) => {
    const { at } = draw(strip(100, () => [255, 0, 0]), 'eye', { tip });
    expect(at(330, 60)[0]).toBeGreaterThan(200);
    expect(at(354, 60)[0]).toBeLessThan(200);
  });

  it('a tip narrows', () => {
    // [from, to] across the blade, as shares of its half width.
    expect(tipEdges(0, 8, 'parabolic')).toEqual([-1, 1]);
    const near = tipEdges(tipLength(8, 'parabolic') * 0.9, 8, 'parabolic')!;
    expect(near[1]).toBeLessThan(0.4);
    expect(near[0]).toBeCloseTo(-near[1]);
    expect(tipEdges(1000, 8, 'parabolic')).toBeNull();
  });

  it('draws the plastic tube only where the blade is', () => {
    const canvas = createTestCanvas(W, H);
    const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
    drawShell(ctx, { startX: 50, length: 300, centerY: 60, radius: 8 });
    const alpha = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data[3]!;
    expect(alpha(200, 54)).toBeGreaterThan(10);
    expect(alpha(200, 80)).toBe(0);
    expect(alpha(40, 60)).toBe(0);
    expect(alpha(360, 60)).toBe(0);
  });

  it('shows the order of colors along the blade', () => {
    const { at } = draw(strip(90, (i) => (i < 30 ? [255, 0, 0] : i < 60 ? [0, 255, 0] : [0, 0, 255])), 'eye');
    const strongest = (c: number[]) => c.indexOf(Math.max(...c));
    expect([100, 200, 300].map((x) => strongest(at(x, 60)))).toEqual([0, 1, 2]);
  });

  it('draws nothing for a dark blade', () => {
    const { result, at } = draw(strip(50, () => [0, 0, 0]), 'eye');
    expect(result).toBeNull();
    expect(at(200, 60)).toEqual([0, 0, 0]);
  });

  it('a wider halo setting is brighter around the blade, and 0 turns it off', () => {
    const leds = strip(100, () => [0, 0, 255]);
    const around = (haloScale: number) => draw(leds, 'eye', { haloScale }).at(200, 40)[2]!;
    expect(around(1)).toBeGreaterThan(around(0.4));
    expect(around(0.4)).toBeGreaterThan(0);
    expect(around(0)).toBe(0);
  });

  it('needs fewer spots for its glow on the lower graphics settings, and stays about as bright', () => {
    const blue = strip(60, () => [20, 60, 255]);
    const [high, low] = [draw(blue, 'camera'), draw(blue, 'camera', { haloSpots: GRAPHICS.low.glowSpots / 4 })];
    expect(low.result!.halo.width).toBeLessThan(high.result!.halo.width);
    expect(Math.abs(low.at(200, 35)[2]! - high.at(200, 35)[2]!)).toBeLessThan(12);
  });

  it('fades out before the edge of a small canvas', () => {
    const { at } = draw(strip(100, () => [255, 255, 255]), 'camera', { fadeAtEdges: true });
    for (const [x, y] of [[200, 0], [200, H - 1], [0, 60], [W - 1, 60]]) {
      expect(Math.max(...at(x!, y!))).toBeLessThan(12);
    }
  });

  // ─── Flat blades ───

  const flat = (cover: CoverId = 'none', more: Partial<FlatBlade> = {}): FlatBlade => ({ ...USUAL_FLAT, ...pickCover(cover), ...more });
  const RED = strip(100, () => [255, 0, 0]);
  /** 20 px half width: big enough to look between the edges. The blade goes from y 40 to 80. */
  const drawFlat = (blade: FlatBlade, extra = {}, leds = RED) => draw(leds, 'eye', { flat: blade, radius: 20, ...extra });

  it.each(FLAT_OUTLINES.map((o) => o.id))('a flat blade (%s) starts at full width in line with the hilt and closes at the end', (outline) => {
    expect(flatEdges(0, 48, outline)!.map((v) => v + 0)).toEqual([-1, 1]);
    const [back, edge] = flatEdges(48 - 1e-4, 48, outline)!;
    expect(edge - back).toBeLessThan(0.02);
    expect(flatEdges(48, 48, outline)).toBeNull();
    for (let u = 0; u < 48; u += 0.25) {
      const [from, to] = flatEdges(u, 48, outline)!;
      expect(to).toBeGreaterThan(from);
    }
  });

  it('has the back on top and the point on it, and only the curved one leaves the line', () => {
    const at = (outline: FlatBlade['outline']) => flatEdges(47.99, 48, outline)![0];
    expect(at('slant')).toBeCloseTo(-1);
    expect(at('straight')).toBeCloseTo(-1);
    expect(at('point')).toBeCloseTo(0, 1);
    expect(at('curved')).toBeLessThan(-3);
  });

  it('a cover is dark where the bare blade is lit, and the LEDs beside it keep their color', () => {
    const bare = drawFlat(flat()).at(200, 60);
    const covered = drawFlat(flat('middle')).at(200, 60);
    expect(bare[0]).toBeGreaterThan(200);
    expect(Math.max(...covered)).toBeLessThan(80);
    // An open stretch of 4 px along both edges.
    for (const y of [42, 77]) {
      const [r, g, b] = drawFlat(flat('middle')).at(200, y);
      expect(r).toBeGreaterThan(200);
      expect(r).toBeGreaterThan(g! * 2);
      expect(r).toBeGreaterThan(b! * 2);
    }
  });

  it('each cover leaves light where its picture says', () => {
    const lit = (cover: CoverId, x: number, y: number) => drawFlat(flat(cover)).at(x, y)[0]! > 200;
    expect([lit('edge', 200, 41), lit('edge', 200, 60), lit('edge', 200, 75)]).toEqual([true, false, true]);
    expect([lit('back', 200, 41), lit('back', 200, 60), lit('back', 200, 75)]).toEqual([false, false, true]);
    expect([lit('base', 60, 60), lit('base', 200, 60)]).toEqual([false, true]);
    // The first opening is around 3 half widths from the hilt.
    expect([lit('cutouts', 110, 60), lit('cutouts', 110, 43), lit('cutouts', 60, 60)]).toEqual([true, false, false]);
  });

  it('keeps the glow in where it covers an edge, and lets it out beside the open one', () => {
    const { at } = drawFlat(flat('back'));
    const [above, below] = [at(200, 34)[0]!, at(200, 86)[0]!];
    expect(below).toBeGreaterThan(above * 1.3);
    const all = drawFlat(flat()).at(200, 34)[0]!;
    expect(above).toBeLessThan(all);
  });

  it('gives back a little of the light next to it, more on silver than on black', () => {
    const beside = (coverColor: FlatBlade['coverColor']) => {
      const [r, g] = drawFlat(flat('middle', { coverColor })).at(200, 46).map((c) => (c / 255) ** 2.2);
      return r! - g!;
    };
    expect(beside('black')).toBeGreaterThan(0);
    expect(beside('silver')).toBeGreaterThan(beside('black'));
  });

  it('shows the cover past the lit part only together with the plastic', () => {
    const half = strip(100, (i) => (i < 50 ? [255, 0, 0] : [0, 0, 0]));
    const silver = flat('middle', { coverColor: 'silver' });
    expect(drawFlat(silver, {}, half).at(300, 60)[2]).toBeLessThan(20);
    expect(drawFlat(silver, { showCover: true }, half).at(300, 60)[2]).toBeGreaterThan(100);
  });

  it('shows each edge its own side of a folded strip', () => {
    const { at } = drawFlat(flat('middle'), { back: ledBufferFrom(strip(100, () => [0, 0, 255])) });
    const [back, edge] = [at(200, 42), at(200, 77)];
    expect(back[2]).toBeGreaterThan(back[0]! * 2);
    expect(edge[0]).toBeGreaterThan(edge[2]! * 2);
  });

  it('shows cover and plastic of a flat blade that is off', () => {
    const canvas = createTestCanvas(W, H);
    const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
    drawShell(ctx, { startX: 50, length: 300, centerY: 60, radius: 20, flat: flat('middle', { coverColor: 'silver' }) });
    const at = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data;
    expect(at(200, 60)[3]).toBe(255);
    expect(at(200, 42)[3]).toBeGreaterThan(20);
    expect(at(200, 42)[3]).toBeLessThan(200);
    expect(at(200, 90)[3]).toBe(0);
  });

  it('covers stay on the blade at every size, and openings stay inside the cover', () => {
    for (const { id: outline } of FLAT_OUTLINES) {
      for (const { id: cover, amount } of FLAT_COVERS) {
        if (!amount) {
          expect(coverShape(flat(cover, { outline }), 48)).toBeNull();
          continue;
        }
        for (const coverAmount of [amount.min, amount.usual, amount.max]) {
          for (const length of [6, 30, 48]) {
            const shape = coverShape(flat(cover, { outline, coverAmount }), length);
            const where = [outline, cover, coverAmount, length].join(' ');
            expect(shape, where).not.toBeNull();
            for (const [u, v] of [...shape!.outer, ...shape!.holes.flat()]) {
              expect(u, where).toBeGreaterThanOrEqual(0);
              expect(u, where).toBeLessThan(length);
              const [back, edge] = flatEdges(u, length, outline)!;
              expect(v, where).toBeGreaterThan(back - 0.07);
              expect(v, where).toBeLessThan(edge + 0.07);
            }
          }
        }
      }
    }
  });

  it('knows its colors', () => {
    expect(COVER_COLORS.map((c) => c.id)).toEqual(['black', 'dark', 'silver', 'white']);
  });
});

describe('how the plastic spreads the light of the LEDs', () => {
  const along = (leds: number[][], reach: number, at: number) => {
    const out = new Float32Array(3);
    lightAt(Float32Array.from(leds.flat()), at, reach, out);
    return out[0]!;
  };
  const even = Array.from({ length: 40 }, () => [1, 1, 1]);
  const one = Array.from({ length: 41 }, (_, i) => (i === 20 ? [1, 1, 1] : [0, 0, 0]));
  /** How much brighter it is over an LED than between two. */
  const dots = (reach: number) => along(even, reach, 20) / along(even, reach, 20.5);

  it('shows no dots in the usual tube, a hint of them in a light one and a row of them in a clear one', () => {
    expect(dots(tubeReach('medium'))).toBeLessThan(1.03);
    expect(dots(tubeReach('light'))).toBeGreaterThan(1.05);
    expect(dots(tubeReach('trans-white'))).toBeGreaterThan(1.8);
  });

  it('keeps an evenly lit blade even up to its ends', () => {
    for (const at of [0, 1, 5, 20, 39]) expect(Math.abs(along(even, tubeReach('medium'), at) - 1)).toBeLessThan(0.08);
  });

  it('carries a single LED a little way, brightest in its own place', () => {
    const at = [0, 1, 2, 3].map((d) => along(one, tubeReach('medium'), 20 + d));
    expect(at[0]).toBeGreaterThan(at[1]!);
    expect(at[1]).toBeGreaterThan(at[2]!);
    expect(at[2]).toBeGreaterThan(at[3]!);
    expect(at[1]! / at[0]!).toBeGreaterThan(0.2);
    expect(at[3]! / at[0]!).toBeLessThan(0.05);
  });
});
