// The picture the engine shows and the one in the exported code are the same.
import { describe, expect, it } from 'vitest';
import { createStyle } from '../../engine/src/styles/index.js';
import type { StyleContext } from '../../engine/src/types.js';
import { EffectManager, evaluateTemplateString } from '@kyberstation/template-eval';
import { buildAST, designComment, emitCode, generateStyleCode, IMAGE_COLUMNS, IMAGE_ROWS, type BladeConfig } from '../src/index.js';

const LEDS = 144;
const BASE: BladeConfig = {
  baseColor: { r: 0, g: 100, b: 255 }, clashColor: { r: 255, g: 255, b: 255 }, lockupColor: { r: 255, g: 200, b: 50 },
  blastColor: { r: 255, g: 255, b: 200 }, style: 'imageScroll', ignition: 'standard', retraction: 'standard',
  ignitionMs: 300, retractionMs: 500, shimmer: 0, ledCount: LEDS,
};

/** Red rises with the column, green with the row, so every color says where it is from. */
const picture = (width: number, height: number) => ({
  imageWidth: width,
  imageHeight: height,
  imageData: Array.from({ length: width * height }, (_, i) => [
    Math.round((255 * (i % width)) / (width - 1)), Math.round((255 * Math.floor(i / width)) / (height - 1)), 40,
  ]).flat(),
});

function blades(extra: Partial<BladeConfig>, ms: number) {
  const config = { ...BASE, ...extra };
  const saber = evaluateTemplateString(emitCode(buildAST(config).args[0]!.args[0]!, { minified: true }));
  const engine = createStyle('imageScroll');
  const effects = new EffectManager();
  effects.triggerEffectAt('EFFECT_IGNITION', 0);
  for (let t = 0; t <= ms; t += 10) {
    saber.run({ isOn: true, numLeds: LEDS, timeMs: t, deltaMs: 10, swingSpeed: 0, bladeAngle: 0, twistAngle: 0, soundLevel: 0, batteryLevel: 1 } as unknown as Parameters<typeof saber.run>[0], effects);
  }
  return Array.from({ length: LEDS }, (_, led) => ({
    saber: saber.getColor(led),
    engine: engine.getColor(led / (LEDS - 1), ms, { config } as unknown as StyleContext),
  }));
}

describe('Image Scroll on the saber', () => {
  const size = picture(IMAGE_COLUMNS, IMAGE_ROWS);
  const cases = (['left-to-right', 'right-to-left', 'bidirectional'] as const).flatMap((scrollDirection) =>
    (['loop', 'once', 'pingpong'] as const).map((scrollRepeatMode) => ({ scrollDirection, scrollRepeatMode })));

  it.each(cases)('$scrollDirection $scrollRepeatMode: the column at each moment is the engine’s', (how) => {
    // 12 columns a second: 83 ms each, looked at in the middle of a column.
    for (const step of [0, 5, 20, 23, 25, 40]) {
      for (const [led, { saber, engine }] of blades({ ...size, ...how, scrollSpeed: 12 }, Math.round((step + 0.5) * (1000 / 12) / 10) * 10).entries()) {
        // Where the two halves meet, the saber blends one step.
        if (how.scrollDirection === 'bidirectional' && Math.abs(led - LEDS / 2) < 6) continue;
        expect(Math.abs(saber.r - engine.r), `red, step ${step}, LED ${led}`).toBeLessThan(6);
        expect(Math.abs(saber.g - engine.g), `green, step ${step}, LED ${led}`).toBeLessThan(18);
      }
    }
  });

  it('keeps the pace of a bigger picture from an older design', () => {
    const code = generateStyleCode({ ...BASE, ...picture(300, 144), scrollSpeed: 30 }, { comments: false }).replace(/\s+/g, '');
    // 300 columns at 30 a second is 10 s, in 24 steps.
    expect(code).toContain('Divide<TimeSinceEffect<>,Int<417>>');
    // One more for the column it rests on.
    expect(code.match(/Gradient</g)).toHaveLength(IMAGE_COLUMNS + 1);
  });

  it.each(['loop', 'once', 'pingpong'])('%s: starts at the first column again with every ignition', (scrollRepeatMode) => {
    const config = { ...BASE, ...size, scrollRepeatMode, scrollSpeed: 12 } as BladeConfig;
    const saber = evaluateTemplateString(emitCode(buildAST(config).args[0]!.args[0]!, { minified: true }));
    const effects = new EffectManager();
    const redAt = (from: number, to: number) => {
      for (let t = from; t <= to; t += 10) {
        saber.run({ isOn: true, numLeds: LEDS, timeMs: t, deltaMs: 10, swingSpeed: 0, bladeAngle: 0, twistAngle: 0, soundLevel: 0, batteryLevel: 1 } as unknown as Parameters<typeof saber.run>[0], effects);
      }
      return saber.getColor(70).r;
    };
    effects.triggerEffectAt('EFFECT_IGNITION', 0);
    expect(redAt(0, 40)).toBe(0);
    const later = redAt(50, 700);
    expect(later).toBeGreaterThan(60);
    // The second time it is as far as it was at the same moment of the first.
    effects.triggerEffectAt('EFFECT_IGNITION', 9_000);
    expect(redAt(9_000, 9_040)).toBe(0);
    expect(redAt(9_050, 9_700)).toBe(later);
  });

  it('reads a picture that went through JSON as a byte array', () => {
    const bytes = JSON.parse(JSON.stringify(new Uint8Array(size.imageData)));
    expect(generateStyleCode({ ...BASE, ...size, imageData: bytes })).toBe(generateStyleCode({ ...BASE, ...size }));
  });

  it('fits into the design comment, so the export can be pasted back in', () => {
    expect(designComment({ ...BASE, ...size }, '')).toBeDefined();
  });

  it('without a picture it is still a blade', () => {
    expect(generateStyleCode(BASE, { comments: false })).toContain('Gradient');
  });
});
