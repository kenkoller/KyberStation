import { describe, expect, it } from 'vitest';
import { cameraDistance, fits, uvYToLedIndex } from '@/components/editor/blade3d/BladeScene3D';

describe('uvYToLedIndex', () => {
  it.each([
    [0, 144, 0], [0.5, 144, 72], [1, 144, 143], [-0.3, 144, 0], [1.7, 144, 143], [0.5, 0, 0], [0.5, 100, 50],
  ])('%f of a blade with %i LEDs is LED %i', (at, leds, led) => {
    expect(uvYToLedIndex(at, leds)).toBe(led);
  });
});

describe('a saber that is swung stays in the view', () => {
  const length = 1.2;
  const wide = cameraDistance(length, 4.5);

  it('keeps its size while it lies', () => {
    expect(fits(length, 0, wide)).toBe(1);
  });

  it('gets smaller the further up it points in a low, wide view', () => {
    const [low, high] = [fits(length, Math.PI / 6, wide), fits(length, Math.PI / 2, wide)];
    expect(low).toBeLessThan(1);
    expect(high).toBeLessThan(low);
    // Straight up it takes nearly the whole height, and points down just the same.
    const height = 2 * Math.tan((6 * Math.PI) / 180) * wide;
    expect((high * length) / height).toBeCloseTo(0.92);
    expect(fits(length, -Math.PI / 2, wide)).toBe(high);
  });

  it('needs no change in a tall view', () => {
    expect(fits(length, Math.PI / 2, cameraDistance(length, 0.8))).toBe(1);
  });
});
