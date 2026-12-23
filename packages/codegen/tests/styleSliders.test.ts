import { describe, expect, it } from 'vitest';
import { generateStyleCode, type BladeConfig } from '../src/index.js';
import { STYLE_PARAMS } from '../../../apps/web/components/editor/blade-style/styleCatalog.js';

const BASE = {
  baseColor: { r: 0, g: 140, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable',
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 300,
  retractionMs: 800,
  shimmer: 0.1,
  ledCount: 144,
} satisfies BladeConfig;
const code = (change: Partial<BladeConfig>) => generateStyleCode({ ...BASE, ...change }, { comments: false }).replace(/\s+/g, '');

describe('a style’s own sliders', () => {
  const sliders = Object.entries(STYLE_PARAMS).flatMap(([style, params]) => params.map((p) => ({ style, ...p })));

  it.each(sliders)('$style $key: the shown default is what the export uses, and both ends change it', ({ style, key, min, max, defaultValue }) => {
    const untouched = code({ style });
    expect(code({ style, [key]: defaultValue })).toBe(untouched);
    expect(code({ style, [key]: min })).not.toBe(code({ style, [key]: max }));
  });

  it('keeps the flame height when only the speed changes', () => {
    expect(code({ style: 'fire', heatSpread: 1 })).toContain('0,5,FireConfig<100,2000,8>');
    expect(code({ style: 'plasma', phaseSpeed: 2 })).toContain('0,10,FireConfig<4,2500,16>');
  });

  it('scrolls a gradient smoothly: starts as the gradient, then wraps', () => {
    const scrolling = code({ style: 'gradient', gradientEnd: { r: 255, g: 0, b: 0 }, gradientSpeed: 1 });
    expect(scrolling).toContain('Stripes<');
    expect(scrolling).not.toContain('Gradient<');
  });

  it('dims the pulse between beats, down to black', () => {
    expect(code({ style: 'pulse', pulseMinBright: 0.5 })).toContain('Pulsing<Mix<Int<16384>,Rgb<0,140,255>,Black>');
  });

  it('ignores broken values from a shared link', () => {
    for (const broken of [Number.NaN, 'fast', null]) {
      expect(code({ style: 'fire', fireSize: broken })).toBe(code({ style: 'fire' }));
      expect(code({ style: 'gradient', gradientSpeed: broken })).toBe(code({ style: 'gradient' }));
    }
    expect(code({ style: 'fire', fireSize: 99 })).toBe(code({ style: 'fire', fireSize: 1 }));
  });
});
