import { describe, expect, it } from 'vitest';
import {
  PHASE_TRIGGERS, buildAST, generateStyleCode, goToPhase, lookOf, requiredPropDefines, validateAST, type BladeConfig, type Phase,
} from '../src/index.js';

const WHITE = { r: 255, g: 255, b: 255 };
const RED = { r: 255, g: 0, b: 0 };
const BASE: BladeConfig = {
  baseColor: { r: 0, g: 90, b: 255 }, clashColor: WHITE, lockupColor: { r: 255, g: 200, b: 80 }, blastColor: WHITE,
  style: 'stable', ignition: 'standard', retraction: 'standard', ignitionMs: 300, retractionMs: 500, shimmer: 0, ledCount: 132,
};
const phase = (id: string, look: Partial<BladeConfig> = {}): Phase => ({ id, look: lookOf({ ...BASE, ...look }) });
const TWO: BladeConfig = { ...BASE, phases: [phase('a'), phase('b', { baseColor: RED })], phase: 0 };
const code = (c: BladeConfig, preview = false) => generateStyleCode(c, { comments: false, preview }).replace(/\s/g, '');

describe('phases', () => {
  it('leave designs with one look as they were', () => {
    for (const phases of [undefined, [], [phase('a')], [null, 3, {}] as unknown as Phase[]]) {
      expect(code({ ...BASE, phases, phaseSwitch: { by: 'clash' } })).toBe(code(BASE));
    }
  });

  it('become one color select, with what they share on top once', () => {
    const out = code(TWO);
    expect(out).toContain('ColorSelect<Variation,TrFade<400>,');
    expect(out.indexOf('Rgb<0,90,255>')).toBeLessThan(out.indexOf('Rgb<255,0,0>'));
    expect(out.match(/SimpleClashL/g)).toHaveLength(1);
    expect(out.match(/InOutTrL/g)).toHaveLength(1);
    const ownClash = code({ ...TWO, phases: [phase('a'), phase('b', { clashColor: RED })] });
    expect(ownClash.match(/SimpleClashL/g)).toHaveLength(2);
  });

  it('all follow the sound when the design does', () => {
    const out = code({ ...TWO, matchSound: { clash: true }, phases: [phase('a'), phase('b', { clashColor: RED })] });
    expect(out.match(/WavLen<>/g)!.length).toBeGreaterThan(1);
    expect(lookOf({ ...BASE, matchSound: { clash: true } })).not.toHaveProperty('matchSound');
  });

  it('can each have their own effect looks', () => {
    const plain = code(TWO);
    const own = code({ ...TWO, phases: [phase('a'), phase('b', { baseColor: RED, effectLooks: { clash: 'bell' } })] });
    expect(own).not.toBe(plain);
    expect(own.match(/SimpleClashL/g)).toHaveLength(1); // only the first phase
    const same = { effectLooks: { clash: 'bell' } };
    const shared = code({ ...TWO, ...same, phases: [phase('a', same), phase('b', { baseColor: RED, ...same })] });
    expect(shared).not.toContain('SimpleClashL');
    expect(shared.length).toBeLessThan(own.length + 50); // on top once, not per phase
  });

  it.each(PHASE_TRIGGERS.map((t) => t.id))('can switch by %s', (by) => {
    const config = { ...TWO, phaseSwitch: { by } };
    expect(validateAST(buildAST(config)).errors).toEqual([]);
    expect(code(config) === code(TWO)).toBe(by === 'menu');
    expect(requiredPropDefines(config)).toEqual(
      by === 'menu' ? ['COLOR_CHANGE_DIRECT'] : by === 'ability' ? ['FETT263_SPECIAL_ABILITIES'] : undefined);
  });

  it('keep each look when switching back and forth', () => {
    const edited = { ...goToPhase(TWO, 1), style: 'fire', layers: [] };
    expect(edited.baseColor).toEqual(RED);
    const back = goToPhase(edited, 0);
    expect([back.style, back.baseColor, 'layers' in back]).toEqual(['stable', BASE.baseColor, false]);
    expect(goToPhase(back, 1)).toMatchObject({ style: 'fire', baseColor: RED });
    // The export doesn't depend on which one is open.
    expect(code(back)).toBe(code(edited));
    expect(code(goToPhase(TWO, 1))).toBe(code(TWO));
  });

  it('share the ignition, the blade and the buttons', () => {
    const next = goToPhase({ ...TWO, ignition: 'center', ledCount: 100, propFileId: 'bc' }, 1);
    expect(next).toMatchObject({ ignition: 'center', ledCount: 100, propFileId: 'bc' });
  });

  it('start the preview with the one that is open', () => {
    const out = code(goToPhase(TWO, 1), true);
    expect(out.indexOf('Rgb<255,0,0>')).toBeLessThan(out.indexOf('Rgb<0,90,255>'));
  });

  it('show the first phase at the first ignition', () => {
    expect(code({ ...TWO, phaseSwitch: { by: 'ignite' } })).toContain('Sum<IncrementModuloF<EffectPulseF<EFFECT_IGNITION>,Int<2>,Int<1>>,Int<1>>');
  });

  it('use every look for what the saber needs', () => {
    const spells = { ...TWO, phases: [phase('a'), phase('b', { style: 'twoSpells' })], phaseSwitch: { by: 'clash' as const } };
    expect(requiredPropDefines(spells)).toEqual(['FETT263_SPECIAL_ABILITIES']);
  });

  it('survive a damaged look', () => {
    const broken = { ...TWO, phases: [phase('a'), { id: 'b', look: {} }] };
    expect(() => code(broken)).not.toThrow();
  });
});
