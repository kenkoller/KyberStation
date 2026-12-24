// The original blades: one idea each, built from layers, reactions, phases and
// routes. Every part must reach the exported code, or the blade in the hand
// doesn't do what its description says.

import { describe, expect, it } from 'vitest';
import { ALL_PRESETS, ORIGINAL_PRESETS } from '../src/index.js';
import {
  buildAST, describeRoutes, generateStyleCode, lookOf, validateAST,
} from '../../codegen/src/index.js';
import { amountOf, MAX_LAYERS, MAX_REACTIONS, REACTION_ACTIONS, REACTION_TRIGGERS } from '../../codegen/src/composition.js';
import { MAX_PHASES, PHASE_TRIGGERS } from '../../codegen/src/phases.js';
import type { BladeConfig } from '../../codegen/src/types.js';

const configOf = (preset: { config: unknown }) => preset.config as BladeConfig;
const codeOf = (config: BladeConfig) => generateStyleCode(config, { comments: false });
/** The code without its colors: two blades that share this are recolors. */
const shapeOf = (config: BladeConfig) => codeOf(config).replace(/Rgb(16)?<[^>]*>/g, 'Rgb');

type Part = Record<string, unknown> & { id: string };
const partsOf = (look: object, key: 'layers' | 'reactions'): Part[] => ((look as Record<string, unknown>)[key] as Part[] | undefined) ?? [];
const without = (list: readonly Part[], part: Part) => list.filter((p) => p !== part);

/** The design with `change` made to one of its looks (or to the design itself, when it has only one). */
const withLook = (config: BladeConfig, index: number, change: object): BladeConfig => {
  if (!config.phases) return { ...config, ...change };
  const phases = config.phases.map((phase, i) => (i === index ? { ...phase, look: { ...phase.look, ...change } } : phase));
  return { ...config, ...(index === 0 ? change : {}), phases };
};
const looksOf = (config: BladeConfig): object[] => config.phases?.map((phase) => phase.look) ?? [config];

describe('original presets', () => {
  it('are in the gallery, with ids and names nobody else has', () => {
    expect(ORIGINAL_PRESETS.length).toBeGreaterThanOrEqual(20);
    for (const preset of ORIGINAL_PRESETS) {
      expect(preset.id).toMatch(/^original-[a-z]+(-[a-z]+)*$/);
      expect(ALL_PRESETS.filter((p) => p.id === preset.id), preset.id).toEqual([preset]);
      expect(ALL_PRESETS.filter((p) => p.name.toLowerCase() === preset.name.toLowerCase()), preset.name).toEqual([preset]);
      expect(preset.config.name).toBe(preset.name);
      expect([preset.continuity, preset.screenAccurate, preset.author]).toEqual(['creative', false, 'KyberStation']);
    }
  });

  it('say what they do in short plain sentences', () => {
    for (const { id, description } of ORIGINAL_PRESETS) {
      expect(description, id).toBeTruthy();
      expect(description, id).not.toMatch(/[—–;!]/);
      for (const sentence of description!.split(/(?<=\.) /)) expect(sentence.split(' ').length, `${id}: ${sentence}`).toBeLessThanOrEqual(26);
    }
  });

  it('are not recolors: no other preset has the same code, even with the colors taken out', () => {
    const owners = new Map<string, string[]>();
    for (const preset of ALL_PRESETS) {
      const shape = shapeOf(configOf(preset));
      owners.set(shape, [...(owners.get(shape) ?? []), preset.id]);
    }
    for (const preset of ORIGINAL_PRESETS) expect(owners.get(shapeOf(configOf(preset)))).toEqual([preset.id]);
  });

  it('use phases in a third of them at most', () => {
    expect(ORIGINAL_PRESETS.filter((p) => p.config.phases).length).toBeLessThanOrEqual(ORIGINAL_PRESETS.length / 3);
  });

  describe.each(ORIGINAL_PRESETS.map((p) => [p.id, configOf(p)] as const))('%s', (_, config) => {
    const code = codeOf(config);

    it('generates valid code', () => {
      expect(validateAST(buildAST(config)).errors).toEqual([]);
      expect(code).toMatch(/^StylePtr<[\s\S]+>\(\)/);
      expect(code).not.toContain('EffectPosition<');
      expect(code).not.toContain('TimeSinceEffect<');
    });

    it('stays small enough to share a board with other blades', () => {
      expect(generateStyleCode(config, { comments: false, minified: true }).length).toBeLessThan(4000);
    });

    it('needs each of its layers and reactions', () => {
      looksOf(config).forEach((look, i) => {
        for (const key of ['layers', 'reactions'] as const) {
          const parts = partsOf(look, key);
          expect(parts.length).toBeLessThanOrEqual(key === 'layers' ? MAX_LAYERS : MAX_REACTIONS);
          expect(new Set(parts.map((p) => p.id)).size).toBe(parts.length);
          for (const part of parts) {
            expect(codeOf(withLook(config, i, { [key]: without(parts, part) })), `${key} ${part.id}`).not.toBe(code);
          }
        }
      });
    });

    it('asks its reactions only for things ProffieOS can do, within their limits', () => {
      for (const reaction of looksOf(config).flatMap((look) => partsOf(look, 'reactions'))) {
        const info = REACTION_TRIGGERS.find((t) => t.id === reaction.when);
        expect(info, `${reaction.id}: when ${String(reaction.when)}`).toBeDefined();
        expect(REACTION_ACTIONS.some((a) => a.id === reaction.do), `${reaction.id}: do ${String(reaction.do)}`).toBe(true);
        if (reaction.amount !== undefined) expect(amountOf(info!, reaction.amount), reaction.id).toBe(reaction.amount);
        if (reaction.gradual) expect(info!.gradual, reaction.id).toBe(true);
        if (reaction.while !== undefined) {
          const gate = REACTION_TRIGGERS.find((t) => t.id === reaction.while);
          expect(gate?.kind, reaction.id).toBe('state');
          if (reaction.whileAmount !== undefined) expect(amountOf(gate!, reaction.whileAmount), reaction.id).toBe(reaction.whileAmount);
        }
      }
    });

    if (config.modulation) {
      it('keeps every route live', () => {
        const { modulation } = config;
        expect(describeRoutes(config).map((r) => r.live)).toEqual(modulation!.bindings.map(() => true));
        for (const binding of modulation!.bindings) {
          const bindings = modulation!.bindings.filter((b) => b !== binding);
          expect(codeOf({ ...config, modulation: { ...modulation!, bindings } }), binding.id).not.toBe(code);
        }
      });
    }

    if (config.phases) {
      it('needs each of its phases, and starts in the first one', () => {
        const phases = config.phases!;
        expect(phases.length).toBeGreaterThan(1);
        expect(phases.length).toBeLessThanOrEqual(MAX_PHASES);
        expect(new Set(phases.map((p) => p.id)).size).toBe(phases.length);
        expect(PHASE_TRIGGERS.some((t) => t.id === config.phaseSwitch?.by)).toBe(true);
        // The design itself holds the look of the phase it is in.
        expect(config.phase).toBe(0);
        expect(lookOf(config)).toEqual(phases[0]!.look);
        for (const phase of phases) {
          expect(lookOf(phase.look as BladeConfig), phase.id).toEqual(phase.look);
          const rest = phases.filter((p) => p !== phase);
          expect(codeOf({ ...config, ...rest[0]!.look, phases: rest }), phase.id).not.toBe(code);
        }
      });
    }
  });
});
