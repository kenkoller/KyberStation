import { describe, it, expect } from 'vitest';
import { srgbToLinear, linearToSrgb } from '@/lib/blade/colorSpace';

describe('colorSpace — sRGB↔linear roundtrip', () => {
  it('is within ±1/255 for every 8-bit sRGB value', () => {
    for (let c = 0; c < 256; c++) {
      const linear = srgbToLinear(c);
      const back = linearToSrgb(linear);
      expect(Math.abs(back - c)).toBeLessThanOrEqual(1);
    }
  });

  it('maps 0 → 0 and 255 → 1 exactly', () => {
    expect(srgbToLinear(0)).toBe(0);
    expect(srgbToLinear(255)).toBeCloseTo(1, 10);
    expect(linearToSrgb(0)).toBe(0);
    expect(linearToSrgb(1)).toBe(255);
  });

  it('clamps negative and >1 linear input on the way back to sRGB', () => {
    expect(linearToSrgb(-0.5)).toBe(0);
    expect(linearToSrgb(2.0)).toBe(255);
  });
});
