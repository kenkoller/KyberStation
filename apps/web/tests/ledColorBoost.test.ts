import { describe, expect, it } from 'vitest';
import type { BladeConfig } from '@kyberstation/engine';
import { boostColor, boostConfigColors } from '@/lib/ledColorBoost';

const saturation = ({ r, g, b }: { r: number; g: number; b: number }) =>
  (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b);

describe('boostColor', () => {
  it('raises saturation and keeps the brightest channel', () => {
    const before = { r: 90, g: 140, b: 255 };
    const after = boostColor(before, 0.4);
    expect(after.b).toBe(255);
    expect(saturation(after)).toBeGreaterThan(saturation(before));
  });

  it('keeps the hue', () => {
    const before = { r: 100, g: 150, b: 200 };
    const after = boostColor(before, 0.8);
    // Hue position of the middle channel between min and max.
    const mid = (c: typeof before) => (c.g - c.r) / (c.b - c.r);
    expect(mid(after)).toBeCloseTo(mid(before), 1);
  });

  it.each([
    { r: 255, g: 255, b: 255 },
    { r: 255, g: 244, b: 230 },
    { r: 0, g: 0, b: 0 },
    { r: 255, g: 0, b: 0 },
  ])('leaves whites, black and pure colors alone: %o', (color) => {
    expect(boostColor(color, 0.8)).toEqual(color);
  });
});

describe('boostConfigColors', () => {
  const config = {
    baseColor: { r: 90, g: 140, b: 255 },
    clashColor: { r: 255, g: 255, b: 255 },
    lockupColor: { r: 255, g: 200, b: 80 },
    blastColor: { r: 255, g: 255, b: 255 },
    style: 'gradient',
    ignition: 'standard',
    retraction: 'standard',
    ignitionMs: 300,
    retractionMs: 500,
    shimmer: 0.1,
    ledCount: 144,
    gradientStops: [{ position: 0.25, color: { r: 200, g: 100, b: 90 } }],
    imageData: new Uint8Array([200, 100, 90]),
  } as BladeConfig;

  it('returns the same config when off', () => {
    expect(boostConfigColors(config, 'off')).toBe(config);
  });

  it('boosts nested colors, leaves everything else, and does not mutate', () => {
    const original = structuredClone(config);
    const boosted = boostConfigColors(config, 'vivid');
    expect(config).toEqual(original);
    expect(boosted.baseColor).toEqual(boostColor(config.baseColor, 0.4));
    expect(boosted.gradientStops).toEqual([
      { position: 0.25, color: boostColor({ r: 200, g: 100, b: 90 }, 0.4) },
    ]);
    expect(boosted.clashColor).toEqual(config.clashColor);
    expect(boosted.imageData).toBe(config.imageData);
    expect(boosted.ignitionMs).toBe(300);
  });
});
