// ProffieOS 7.12 makes a new detector every frame for `TimeSinceEffect<EFFECT_X>`,
// `EffectPosition<EFFECT_X>`, `WavNum<EFFECT_X>` and `WavLen<EFFECT_X>`, and
// compares with memory that detector never set (blades/blade_base.h). So they
// can miss the effect. `Trigger<>`, or the empty form inside an effect layer,
// keep theirs. Nothing we write may use the first kind.
import { describe, expect, it } from 'vitest';
import { STYLE_REGISTRY } from '../../engine/src/styles/index.js';
import { ALL_PRESETS } from '../../presets/src/index.js';
import { ignitionCases } from '../../../scripts/ignition-cases.mjs';
import { mixedCases } from '../../../scripts/mixed-cases.mjs';
import { phaseCases } from '../../../scripts/phase-cases.mjs';
import { STYLE_SLIDER_CASES } from '../../../scripts/style-slider-cases.mjs';
import { TUNING_CASES } from '../../../scripts/tuning-cases.mjs';
import * as codegen from '../src/index.js';
import type { BladeConfig } from '../src/index.js';

const BASE = {
  baseColor: { r: 0, g: 100, b: 255 }, clashColor: { r: 255, g: 255, b: 255 }, lockupColor: { r: 255, g: 200, b: 50 },
  blastColor: { r: 255, g: 255, b: 200 }, style: 'stable', ignition: 'standard', retraction: 'standard',
  ignitionMs: 300, retractionMs: 500, shimmer: 0.1, ledCount: 144,
} as BladeConfig;

/**
 * Sound matching is the one exception: `InOutTrL` has no effect of its own, so
 * it has to name one. soundMatch.ts says why that works on the board.
 */
const unsafe = (extra: object): string[] => {
  const code = codegen.generateStyleCode({ ...BASE, ...extra } as BladeConfig, { comments: false }).replace(/\s/g, '');
  const matched = (extra as { matchSound?: object }).matchSound !== undefined;
  return [...code.matchAll(/(?:TimeSinceEffect|EffectPosition|WavNum|WavLen)<EFFECT_\w+>/g)].map(([form]) => form)
    .filter((form) => !(matched && /^WavLen<EFFECT_(IGNITION|RETRACTION)>$/.test(form)));
};
const check = (cases: Record<string, object>) => {
  expect(Object.keys(cases).length).toBeGreaterThan(5);
  for (const [name, extra] of Object.entries(cases)) expect(unsafe(extra), name).toEqual([]);
};
const each = (ids: readonly string[], design: (id: string) => object) => Object.fromEntries(ids.map((id) => [id, design(id)]));

describe('no generated code uses a form that can miss its effect', () => {
  it('styles, with their sliders', () => {
    check(each(Object.keys(STYLE_REGISTRY), (style) => ({ style })));
    check(STYLE_SLIDER_CASES);
    check(TUNING_CASES);
  });

  it('ignitions and retractions', () => {
    const ids = [...new Set(codegen.TRANSITION_MAPPINGS.map((m) => m.id))];
    check(each(ids, (id) => ({ ignition: id, retraction: id })));
    check(each(ids, (id) => ({ ignition: id, retraction: id, matchSound: { ignition: true, retraction: true, blast: true, clash: true } })));
    check(ignitionCases(codegen));
  });

  it('looks, layers, reactions, routes and phases', () => {
    check(phaseCases(codegen, BASE));
    check(mixedCases(codegen, Object.keys(STYLE_REGISTRY), BASE, 60));
  });

  it('presets', () => {
    check(Object.fromEntries(ALL_PRESETS.map((preset) => [preset.id, preset.config])));
  });
});
