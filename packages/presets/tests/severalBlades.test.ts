// Designs for staffs and crossguards. Each blade must really get its own code,
// and every part of a look must do something, or the description isn't true.

import { describe, expect, it } from 'vitest';
import { ALL_PRESETS, SEVERAL_BLADES_PRESETS } from '../src/index.js';
import {
  bladeStart, bladeStyleCode, buildAST, designOfBlade, generateStyleCode, looksOf, sameLook, validateAST, wholeDesign,
} from '../../codegen/src/index.js';
import type { BladeConfig } from '../../codegen/src/types.js';

const configOf = (preset: { config: unknown }) => preset.config as BladeConfig;
const codeOf = (config: BladeConfig) => generateStyleCode(config, { comments: false });
const byName = (name: string) => configOf(SEVERAL_BLADES_PRESETS.find((p) => p.name === name)!);

describe('presets for sabers with several blades', () => {
  it('are in the gallery, with ids and names nobody else has', () => {
    for (const preset of SEVERAL_BLADES_PRESETS) {
      expect(ALL_PRESETS.filter((p) => p.id === preset.id || p.name.toLowerCase() === preset.name.toLowerCase()), preset.name).toEqual([preset]);
      expect(preset.config.name).toBe(preset.name);
      expect([preset.continuity, preset.screenAccurate, preset.author]).toEqual(['creative', false, 'KyberStation']);
    }
    expect(new Set(SEVERAL_BLADES_PRESETS.map((p) => p.shape))).toEqual(new Set(['staff', 'crossguard']));
  });

  it('say which saber they are for, and what a saber with one blade shows', () => {
    for (const { shape, character, topologyNotes, description } of SEVERAL_BLADES_PRESETS) {
      expect(topologyNotes).toContain(`For a ${shape}`);
      expect(topologyNotes).toContain('A saber with one blade shows');
      expect(character).toBe(`Made for a ${shape}`);
      expect(description).not.toMatch(/[—–;!]/);
      for (const sentence of description!.split(/(?<=\.) /)) expect(sentence.split(' ').length, sentence).toBeLessThanOrEqual(26);
    }
  });

  describe.each(SEVERAL_BLADES_PRESETS.map((p) => [p.name, p.shape!, configOf(p)] as const))('%s', (_, shape, config) => {
    const others = shape === 'staff' ? 1 : 2;

    it('has a look for each blade, and valid code for all of them', () => {
      expect(wholeDesign(config)).toBe(config);
      const looks = looksOf(config, others);
      expect(looks).toHaveLength(others + 1);
      for (const look of looks) {
        expect(sameLook(look, config)).toBe(look === looks[0]);
        expect(validateAST(buildAST(look)).errors).toEqual([]);
        expect(generateStyleCode(look, { comments: false, minified: true }).length).toBeLessThan(5500);
      }
      expect(codeOf(looks[1]!)).not.toBe(codeOf(looks[0]!));
    });

    it('needs each of its layers and reactions', () => {
      for (const look of looksOf(config, others)) {
        for (const key of ['layers', 'reactions'] as const) {
          for (const part of look[key] ?? []) {
            const rest = (look[key] as Array<{ id: string }>).filter((p) => p !== part);
            expect(codeOf({ ...look, [key]: rest } as BladeConfig), `${key} ${part.id}`).not.toBe(codeOf(look));
          }
        }
      }
    });
  });

  it('do what they promise', () => {
    const waits = SEVERAL_BLADES_PRESETS.filter((p) => bladeStart(configOf(p), 1).afterMain).map((p) => p.name);
    expect(waits).toEqual(['Counterweight', 'Temper']);
    expect(bladeStyleCode(byName('Counterweight'), 'second', 132, { comments: false })).toContain('IgnitionDelay<700,');
    // Opposite on the color wheel: 226 and 46 degrees.
    const { baseColor: a } = byName('Counterweight');
    const { baseColor: b } = designOfBlade(byName('Counterweight'), 1);
    for (const channel of ['r', 'g', 'b'] as const) expect(a[channel] + b[channel]).toBe(255);
    expect([1, 2].map((blade) => designOfBlade(byName('Port and Starboard'), blade).baseColor)).toEqual([{ r: 255, g: 0, b: 0 }, { r: 0, g: 255, b: 40 }]);
    expect([1, 2].map((blade) => designOfBlade(byName('Two Voices'), blade).style)).toEqual(['pulse', 'sithFlicker']);
  });
});
