import { describe, expect, it } from 'vitest';
import { crystalGlow, cssStops, forLeds, fromHex, onScreen, toCss, toHex } from '@/lib/ledColor';
import { ledColorName } from '@/lib/saberColorNames';

describe('LED numbers and screen colors', () => {
  it('match ProffieOS, whose named colors are web colors turned into LED numbers', () => {
    // [web color, common/color.h]
    for (const [web, os] of [
      [[255, 69, 0], [255, 14, 0]], // OrangeRed
      [[255, 140, 0], [255, 68, 0]], // DarkOrange
      [[0, 191, 255], [0, 135, 255]], // DeepSkyBlue
      [[255, 20, 147], [255, 1, 75]], // DeepPink
    ]) {
      const led = forLeds({ r: web![0]!, g: web![1]!, b: web![2]! });
      [led.r, led.g, led.b].forEach((v, i) => expect(Math.abs(v - os![i]!)).toBeLessThanOrEqual(2));
    }
  });

  it('leave black, white and the full colors alone', () => {
    for (const c of [{ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }, { r: 255, g: 0, b: 0 }]) {
      expect(onScreen(c)).toEqual(c);
      expect(forLeds(c)).toEqual(c);
    }
  });

  it('show a dimmed LED as bright as it looks', () => {
    expect(onScreen({ r: 128, g: 0, b: 0 })).toEqual({ r: 188, g: 0, b: 0 });
    expect(crystalGlow({ r: 0, g: 0, b: 128 })).toEqual({ color: 'rgb(0, 0, 255)', level: 188 / 255 });
  });

  it('come back as they were from a color input', () => {
    // The brightest numbers are closer together than a screen can show.
    for (let v = 0; v < 256; v++) expect(Math.abs(fromHex(toHex({ r: v, g: 0, b: 0 })).r - v)).toBeLessThanOrEqual(1);
    expect(fromHex('nonsense')).toEqual({ r: 0, g: 0, b: 0 });
  });

  it('are written as CSS', () => {
    expect(toCss({ r: 0, g: 60, b: 255 })).toBe('rgb(0, 133, 255)');
    expect(toCss({ r: 0, g: 60, b: 255 }, 0.5)).toBe('rgba(0, 133, 255, 0.5)');
  });

  it('are named as seen', () => {
    expect(ledColorName(forLeds({ r: 0, g: 140, b: 255 }))).not.toBe(ledColorName({ r: 0, g: 140, b: 255 }));
  });

  it('fade evenly in light along a gradient', () => {
    const stops = cssStops([{ position: 0, color: { r: 0, g: 0, b: 0 } }, { position: 1, color: { r: 255, g: 255, b: 255 } }]);
    expect(stops).toMatch(/^#000000 0\.0%, /);
    expect(stops).toContain('#bcbcbc 50.0%');
    expect(stops).toMatch(/#ffffff 100\.0%$/);
  });
});
