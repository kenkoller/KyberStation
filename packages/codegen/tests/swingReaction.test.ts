// A swing adds a color or light to any style, on the saber as in the preview.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EffectManager, PROFFIE_MAX, evaluateTemplateString } from '@kyberstation/template-eval';
import { buildAST, emitCode, generateStyleCode } from '../src/index.js';
import type { BladeConfig } from '../src/index.js';

const config = (extra: Partial<BladeConfig> = {}): BladeConfig => ({
  baseColor: { r: 0, g: 0, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 50 },
  blastColor: { r: 255, g: 255, b: 200 },
  style: 'stable', ignition: 'standard', retraction: 'standard',
  ignitionMs: 100, retractionMs: 100, shimmer: 0, ledCount: 10,
  ...extra,
});

/** The middle LED of a lit blade at this swing speed (0-1), as 0-255. */
function middle(c: BladeConfig, swing: number): number[] {
  const blade = evaluateTemplateString(emitCode(buildAST(c), { minified: true }));
  const effects = new EffectManager();
  effects.triggerEffectAt('EFFECT_IGNITION', 0);
  for (let t = 0; t <= 1000; t += 10) {
    blade.run({
      isOn: true, numLeds: 10, timeMs: t, deltaMsF: 10, swingSpeed: swing * PROFFIE_MAX, bladeAngle: 16384,
      twistAngle: 16384, soundLevel: 0, batteryLevel: PROFFIE_MAX, variation: 0,
    }, effects);
  }
  const { r, g, b } = blade.getColor(5);
  return [r, g, b].map((v) => Math.round(v));
}

// `stable` flickers by chance; hold it still so blades can be compared.
beforeEach(() => void vi.spyOn(Math, 'random').mockReturnValue(0.5));
afterEach(() => vi.restoreAllMocks());

describe('swing reaction', () => {
  it('adds nothing to a design without one', () => {
    expect(generateStyleCode(config({ motionSwingBrighten: 0 }))).toBe(generateStyleCode(config()));
  });

  it('turns to the second color at full swing and back at rest', () => {
    const c = config({ motionSwingColorShift: { r: 255, g: 0, b: 0 } });
    expect(middle(c, 0)).toEqual(middle(config(), 0));
    const [r, , b] = middle(c, 1);
    expect(r).toBeGreaterThan(250);
    expect(b).toBeLessThan(5);
  });

  it('gets brighter with the swing', () => {
    const c = config({ motionSwingBrighten: 45 });
    const sum = (swing: number) => middle(c, swing).reduce((a, v) => a + v, 0);
    expect(middle(c, 0)).toEqual(middle(config(), 0));
    expect(sum(0.5)).toBeGreaterThan(sum(0));
    expect(sum(1)).toBeGreaterThan(sum(0.5));
  });

  it('works on every kind of style', () => {
    for (const style of ['fire', 'aurora', 'unstable', 'tidal']) {
      const code = generateStyleCode(config({ style, motionSwingBrighten: 45 }), { comments: false });
      expect(code.replace(/\s+/g, '')).toContain('AlphaL<White,Scale<SwingSpeed<400>,Int<0>,Int<14746>>>');
    }
  });
});
