import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BladeLight, showLight, tipEdges, tipLength, tubeLight, type BladeLook } from '@/lib/blade/light';
import { BLADE_TIPS } from '@/lib/blade/previewSaber';
import { drawShell } from '@/lib/blade/shell';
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

  it('a tip narrows, and a sword is cut at a slant', () => {
    // [from, to] across the blade, as shares of its half width.
    expect(tipEdges(0, 8, 'parabolic', 'round')).toEqual([-1, 1]);
    const near = tipEdges(tipLength(8, 'parabolic', 'round') * 0.9, 8, 'parabolic', 'round')!;
    expect(near[1]).toBeLessThan(0.4);
    expect(near[0]).toBeCloseTo(-near[1]);
    const slant = tipEdges(tipLength(8, undefined, 'sword') * 0.5, 8, undefined, 'sword')!;
    expect(slant).toEqual([0, 1]);
    expect(tipEdges(1000, 8, 'parabolic', 'round')).toBeNull();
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

  it('fades out before the edge of a small canvas', () => {
    const { at } = draw(strip(100, () => [255, 255, 255]), 'camera', { fadeAtEdges: true });
    for (const [x, y] of [[200, 0], [200, H - 1], [0, 60], [W - 1, 60]]) {
      expect(Math.max(...at(x!, y!))).toBeLessThan(12);
    }
  });
});
