import { describe, expect, it } from 'vitest';
import { buildAST, generateStyleCode, validateAST, type BladeConfig } from '../src/index.js';

const BASE = {
  baseColor: { r: 0, g: 90, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable',
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 300,
  retractionMs: 500,
  shimmer: 0,
  ledCount: 132,
} as BladeConfig;

const code = (extra: Partial<BladeConfig> = {}) => generateStyleCode({ ...BASE, ...extra }, { comments: false });

/** Each slider with what has to be on for it to matter. */
const SLIDERS: Array<[key: string, value: unknown, needs?: Partial<BladeConfig>]> = [
  ['noiseIntensity', 60],
  ['noiseScale', 80, { noiseIntensity: 60 }],
  ['noiseSpeed', 80, { noiseIntensity: 60 }],
  ['noiseOctaves', 5, { noiseIntensity: 60 }],
  ['noiseTurbulence', 80, { noiseIntensity: 60 }],
  ['motionAngleInfluence', 60],
  ['motionTwistResponse', 60],
  ['motionSwingSensitivity', 90, { motionSwingBrighten: 50 }],
  ['motionSmoothing', 60, { motionSwingBrighten: 50 }],
  ['colorHueShiftSpeed', 60],
  ['colorSaturationPulse', 60],
  ['colorBrightnessWave', 60],
  ['spatialWaveSpeed', 80, { colorBrightnessWave: 60 }],
  ['spatialDirection', 'tip-to-hilt', { colorBrightnessWave: 60 }],
  ['spatialSpread', 90, { colorBrightnessWave: 60 }],
  ['spatialPhase', 180, { colorBrightnessWave: 60 }],
  ['colorFlickerRate', 60],
  ['colorFlickerDepth', 90, { colorFlickerRate: 60 }],
  ['blendSecondaryAmount', 50, { blendSecondaryStyle: 'fire' }],
  ['blendSecondaryStyle', 'aurora', { blendSecondaryAmount: 50 }],
  ['blendMaskType', 'gradient', { blendSecondaryStyle: 'fire', blendSecondaryAmount: 50 }],
  ['tipColor', { r: 255, g: 0, b: 0 }],
  ['tipLength', 30, { tipColor: { r: 255, g: 0, b: 0 } }],
  ['tipFade', 90, { tipColor: { r: 255, g: 0, b: 0 } }],
  ['emitterFlare', 60],
  ['emitterFlareWidth', 30, { emitterFlare: 60 }],
];

describe('Advanced sliders', () => {
  it.each(SLIDERS)('%s reaches the exported code', (key, value, needs = {}) => {
    const config = { ...BASE, ...needs, [key]: value };
    expect(code(config)).not.toBe(code(needs));
    expect(validateAST(buildAST(config)).errors).toEqual([]);
  });

  it('adds nothing at rest', () => {
    const atRest = {
      noiseIntensity: 0, motionAngleInfluence: 0, motionTwistResponse: 0, motionSmoothing: 0, motionSwingBrighten: 0,
      colorHueShiftSpeed: 0, colorSaturationPulse: 0, colorBrightnessWave: 0, colorFlickerRate: 0,
      blendSecondaryStyle: '', blendSecondaryAmount: 0, emitterFlare: 0,
    };
    expect(code(atRest)).toBe(code());
    // Settings that only shape something else don't add anything alone.
    expect(code({ noiseScale: 80, noiseOctaves: 6, colorFlickerDepth: 100, spatialPhase: 90, tipLength: 40, emitterFlareWidth: 40 })).toBe(code());
  });

  it('survives every slider at its limits, on every wave direction and mask', () => {
    for (const spatialDirection of ['hilt-to-tip', 'tip-to-hilt', 'center-out', 'edges-in']) {
      for (const blendMaskType of ['none', 'gradient', 'noise', 'wave']) {
        const all = Object.fromEntries(SLIDERS.map(([key, value]) => [key, typeof value === 'number' ? 100 : value]));
        const config = { ...BASE, ...all, noiseOctaves: 6, spatialPhase: 355, spatialDirection, blendMaskType, motionSwingBrighten: 100 } as BladeConfig;
        expect(validateAST(buildAST(config)).errors).toEqual([]);
        expect(code(config)).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });

  it('keeps tuning out of the effects, so a clash is still a clash', () => {
    const tuned = code({ noiseIntensity: 60, tipColor: { r: 255, g: 0, b: 0 } });
    expect(tuned.indexOf('SmoothStep')).toBeLessThan(tuned.indexOf('ClashL'));
  });
});
