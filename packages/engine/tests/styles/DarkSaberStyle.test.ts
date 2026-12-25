import { describe, it, expect } from 'vitest';
import { createStyle, DarkSaberStyle } from '../../src/styles/index';
import type { StyleContext, RGB } from '../../src/types';

const config = { baseColor: { r: 200, g: 50, b: 100 }, style: 'darksaber', ledCount: 144 };
const at = (time: number, more: Partial<StyleContext> = {}) =>
  ({ time, swingSpeed: 0, bladeAngle: 0, twistAngle: 0, soundLevel: 0, batteryLevel: 1, clashCount: 0, blastCount: 0, config, ...more }) as StyleContext;
const light = (c: RGB) => c.r + c.g + c.b;

/** The mean light of the middle third over `ms`, after `before` ms. */
function middle(before: number, ms: number, during: (t: number) => Partial<StyleContext>) {
  const style = new DarkSaberStyle();
  let sum = 0, n = 0;
  for (let t = 0; t < before + ms; t += 10) {
    const context = at(t, during(t));
    for (let p = 0.35; p <= 0.65; p += 0.02) {
      const c = light(style.getColor(p, t, context));
      if (t >= before) { sum += c; n++; }
    }
  }
  return sum / n;
}

describe('DarkSaberStyle', () => {
  it('is registered under "darksaber"', () => {
    expect(createStyle('darksaber')).toBeInstanceOf(DarkSaberStyle);
  });

  it('keeps both ends white, still or swinging', () => {
    const style = new DarkSaberStyle();
    for (let t = 0; t < 4000; t += 10) {
      const context = at(t, { swingSpeed: t > 2000 ? 1 : 0 });
      expect(style.getColor(0, t, context)).toEqual({ r: 255, g: 255, b: 255 });
      expect(style.getColor(1, t, context)).toEqual({ r: 255, g: 255, b: 255 });
    }
  });

  it('is nearly black in between at rest, never off, and without the blade color', () => {
    const style = new DarkSaberStyle();
    let sum = 0;
    for (let t = 0; t < 8000; t += 10) {
      const c = style.getColor(0.5, t, at(t));
      expect(light(c)).toBeGreaterThan(0);
      expect(c.b).toBeGreaterThanOrEqual(c.r);
      sum += light(c) / 800;
    }
    expect(sum).toBeLessThan(60);
  });

  it('has ends that waver', () => {
    const style = new DarkSaberStyle();
    const seen = new Set<number>();
    for (let t = 0; t < 4000; t += 10) seen.add(Math.round(light(style.getColor(0.06, t, at(t))) / 50));
    expect(seen.size).toBeGreaterThan(4);
  });

  it('wakes up when swung and after a hit, and calms down again', () => {
    const rest = middle(0, 6000, () => ({}));
    expect(middle(1000, 2000, () => ({ swingSpeed: 1 }))).toBeGreaterThan(rest * 3);
    const hit = (t: number) => ({ clashCount: t >= 1000 ? 1 : 0 });
    expect(middle(1000, 250, hit)).toBeGreaterThan(rest * 3);
    expect(middle(3000, 6000, hit)).toBeLessThan(rest * 2);
  });
});
