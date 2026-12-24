import { describe, expect, it } from 'vitest';
import { BladeEngine } from '../../engine/src/BladeEngine';
import {
  buildSteps, generateStyleCode, IGNITION_STEPS, ignitionFromID, MAX_STEPS, parseStyleCode, readSteps, reconstructConfig,
  retractionFromID, SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS, validateStyleCode, type IgnitionStep,
} from '../src/index.js';
import type { BladeConfig } from '../src/ASTBuilder.js';

const BASE = {
  baseColor: { r: 0, g: 0, b: 255 }, clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 }, blastColor: { r: 255, g: 255, b: 255 },
  style: 'gradient', ignition: 'standard', retraction: 'standard',
  ignitionMs: 1000, retractionMs: 1000, shimmer: 0, ledCount: 132,
} as BladeConfig;
const code = (extra: object, options = {}) =>
  generateStyleCode({ ...BASE, ...extra } as BladeConfig, { comments: false, minified: true, ...options }).replace(/\s/g, '');
const step = (kind: IgnitionStep['kind'], start: number, length: number, extra: Partial<IgnitionStep> = {}): IgnitionStep =>
  ({ id: `${kind}${start}`, kind, start, length, ...extra });
const built = (...steps: IgnitionStep[]) => ({ ignition: 'built', ignitionSteps: steps });

describe('reading steps', () => {
  it.each([undefined, null, 7, 'wipe', {}, [], [null, 3, { kind: 'explode' }]])('%j has none', (value) => {
    expect(readSteps(value)).toEqual([]);
  });

  it('puts what is out of range right', () => {
    const [first, second] = readSteps([
      { id: 'a', kind: 'wipe', start: 99999, length: -4, from: 'moon', pace: 3, to: 'x', color: null },
      { id: 'a', kind: 'flash', start: NaN, length: Infinity, color: { r: 900, g: '4', b: -2 } },
    ]);
    expect(first).toMatchObject({ kind: 'flash', start: 0, length: 100, color: { r: 255, g: 255, b: 0 } });
    expect(second).toMatchObject({ kind: 'wipe', start: 98, length: 2, from: 'hilt', pace: 'even', to: 100 });
    expect(first!.id).not.toBe(second!.id);
  });

  it('keeps no more than the limit', () => {
    expect(readSteps(Array.from({ length: 50 }, (_, i) => step('wipe', i, 5)))).toHaveLength(MAX_STEPS);
  });
});

describe('exporting steps', () => {
  it('only counts when chosen, so trying a preset loses nothing', () => {
    const { ignitionSteps } = built(step('flash', 0, 50));
    expect(code({ ignitionSteps, retractionSteps: ignitionSteps })).toBe(code({}));
  });

  it('is the standard ignition with no steps', () => {
    expect(code({ ignition: 'built', retraction: 'built' })).toBe(code({}));
  });

  it('overlaps steps that light the blade and stacks the rest above', () => {
    const text = code(built(step('wipe', 0, 60), step('wipe', 30, 70, { from: 'tip' }), step('flash', 50, 50, { color: { r: 9, g: 8, b: 7 } })));
    expect(text).toContain('InOutTrL<TrJoin<TrWipeX<Int<600>>,TrConcat<TrDelayX<Int<300>>,TrWipeInX<Int<700>>>>');
    expect(text).toContain('TransitionEffectL<TrConcat<TrDelayX<Int<500>>,TrInstant,Rgb<9,8,7>,TrFadeX<Int<500>>>,EFFECT_IGNITION>');
  });

  it('every step is valid code both ways', () => {
    for (const { id } of IGNITION_STEPS) {
      const steps = [step(id, 10, 60, { from: 'ends', pace: 'faster', to: 40 })];
      const text = code({ ignition: 'built', retraction: 'built', ignitionSteps: steps, retractionSteps: steps });
      expect(validateStyleCode(text).errors, id).toEqual([]);
      expect(parseStyleCode(text).errors, id).toEqual([]);
    }
  });

  it('waits for the last step before the blade counts as on', () => {
    expect(code(built(step('wipe', 0, 30), step('sparks', 50, 50)))).toContain('InOutTrL<TrJoin<TrWipeX<Int<300>>,TrDelayX<Int<1000>>>');
    expect(buildSteps([], 'ignition', 1000)).toBeNull();
  });

  it('shows its flashes only for the hilt position that uses the steps', () => {
    const text = code({ ...built(step('flash', 0, 50)), dualModeIgnition: true, ignitionUp: 'built', ignitionDown: 'center' });
    expect(text).toMatch(/TransitionEffectL<TrSelect<.*?,TrDelayX<Int<1>>,TrConcat<TrInstant,Rgb<255,255,255>/);
  });

  it("doesn't let the clash color in Edit Mode change a step's color", () => {
    const text = code(built(step('flash', 0, 50, { color: { r: 1, g: 2, b: 3 } })), { editMode: true });
    expect(text).toContain('TrInstant,Rgb<1,2,3>,TrFadeX');
  });

  it('runs in the preview from dark to lit and back', () => {
    const steps = [step('slide', 0, 40, { to: 70 }), step('wipe', 40, 40), step('sparks', 20, 60)];
    const config = { ...BASE, ignition: 'built', retraction: 'built', ignitionSteps: steps, retractionSteps: steps };
    const engine = new BladeEngine();
    engine.setPreviewTemplate(generateStyleCode(config, { comments: false }));
    const lit = () => Array.from(engine.getPixels()).reduce((a, b) => a + b, 0);
    const run = (ms: number) => { for (let t = 0; t < ms; t += 10) engine.update(10, config as never); return lit(); };
    engine.ignite(config as never);
    const dark = run(10);
    const full = run(1100);
    expect(engine.state).toBe('on');
    expect(dark).toBeLessThan(full / 10);
    engine.retract();
    expect(run(1100)).toBe(0);
    expect(engine.state).toBe('off');
  });
});

describe('signature transitions', () => {
  it.each([300, 850, 1000, 2470])('are recognized when their code is imported (%i ms)', (ms) => {
    const [ignition, retraction] = [SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS];
    for (let i = 0; i < Math.max(ignition.length, retraction.length); i++) {
      const [on, off] = [ignition[i % ignition.length]!.id, retraction[i % retraction.length]!.id];
      const { ast } = parseStyleCode(code({ ignition: on, retraction: off, ignitionMs: ms, retractionMs: ms }));
      const read = reconstructConfig(ast!);
      expect([read.ignition, read.retraction]).toEqual([on, off]);
      expect(Math.abs(read.ignitionMs! - ms)).toBeLessThanOrEqual(6);
    }
  });

  it('never divide by zero, however short', () => {
    for (const { id } of SIGNATURE_IGNITIONS) expect(ignitionFromID(id, 1)).toBeTruthy();
    for (const { id } of SIGNATURE_RETRACTIONS) expect(retractionFromID(id, 1)).toBeTruthy();
  });
});
