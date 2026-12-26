// The examples that write in the air: what they say is what the saber gets.

import { describe, expect, it } from 'vitest';
import { AIR_PRESETS, ALL_PRESETS } from '../src/index.js';
import { airOf, checkCode, generateStyleCode, readyAir, unpackPicture, waitsInTheDark } from '../../codegen/src/index.js';
import type { BladeConfig } from '../../codegen/src/types.js';

const configOf = (preset: { config: unknown }) => preset.config as BladeConfig;

describe('the blades that write in the air', () => {
  it('are all in the library, each writing something else', () => {
    for (const preset of AIR_PRESETS) expect(ALL_PRESETS).toContain(preset);
    const codes = AIR_PRESETS.map((p) => generateStyleCode(configOf(p), { comments: false }));
    expect(new Set(codes).size).toBe(AIR_PRESETS.length);
    for (const code of codes) expect(code).toMatch(/InTheAir[FL]</);
  });

  it.each(AIR_PRESETS.map((p) => [p.name, p] as const))('%s has dots to show and code without complaints', (_, preset) => {
    const { picture, text } = readyAir(airOf(configOf(preset)));
    expect(unpackPicture(picture!).some((dot) => dot > 0)).toBe(true);
    if (text && /writes [A-Z]{2}/.test(preset.description!)) expect(preset.description).toContain(text);
    expect(checkCode(generateStyleCode(configOf(preset), { comments: false })).problems).toEqual([]);
  });

  it.each(AIR_PRESETS.map((p) => [p.name, p] as const))('%s says what it needs', (_, preset) => {
    expect(preset.description).toContain('long exposure in a dark place');
    expect(preset.description).toContain('dark until you press the blast button');
    expect(waitsInTheDark(configOf(preset))).toBe(true);
  });
});
