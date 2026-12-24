import { describe, expect, it } from 'vitest';
import {
  buildAST, generateStyleCode, REACTION_ACTIONS, REACTION_TRIGGERS, validateAST,
  type BladeConfig, type Reaction, type StyleLayer,
} from '../src/index.js';

const WHITE = { r: 255, g: 255, b: 255 };
const BASE: BladeConfig = {
  baseColor: { r: 0, g: 90, b: 255 }, clashColor: WHITE, lockupColor: { r: 255, g: 200, b: 80 }, blastColor: WHITE,
  style: 'stable', ignition: 'standard', retraction: 'standard', ignitionMs: 300, retractionMs: 500, shimmer: 0, ledCount: 132,
};
const code = (extra: Partial<BladeConfig> = {}) => generateStyleCode({ ...BASE, ...extra }, { comments: false });
const LAYER: StyleLayer = { id: 'a', kind: 'color', color: { r: 255, g: 0, b: 0 }, strength: 80, from: 20, to: 60, softness: 10 };
const REACTION: Reaction = {
  id: 'r', when: 'clash', do: 'color', color: { r: 255, g: 0, b: 0 }, place: 'spot', at: 50, size: 40, strength: 80, holdMs: 200, fadeMs: 500,
};
const layered = (extra: Partial<StyleLayer>) => ({ layers: [{ ...LAYER, ...extra }] });
const reacting = (extra: Partial<Reaction>) => ({ reactions: [{ ...REACTION, ...extra }] });

describe('own layers', () => {
  it.each<Partial<StyleLayer>>([
    { strength: 30 }, { from: 0 }, { to: 100 }, { softness: 50 }, { color: WHITE }, { kind: 'style', style: 'fire' },
    ...(['drift', 'up', 'down', 'tilt', 'twist', 'swing', 'sound'] as const).map((moves) => ({ moves })),
  ])('%o changes the code', (extra) => {
    expect(code(layered(extra))).not.toBe(code(layered({})));
    expect(validateAST(buildAST({ ...BASE, ...layered(extra) })).errors).toEqual([]);
  });

  it('keeps their order, above the style and below the effects', () => {
    const two = code({ layers: [LAYER, { ...LAYER, id: 'b', color: { r: 0, g: 255, b: 0 } }] }).replace(/\s/g, '');
    const [red, green, clash] = ['AlphaL<Rgb<255,0,0>', 'AlphaL<Rgb<0,255,0>', 'SimpleClashL'].map((x) => two.indexOf(x));
    expect(red).toBeGreaterThan(0);
    expect(green).toBeGreaterThan(red!);
    expect(clash).toBeGreaterThan(green!);
  });

  it('leaves hidden and empty ones out', () => {
    for (const extra of [{ hidden: true }, { strength: 0 }, { from: 40, to: 40 }]) expect(code(layered(extra))).toBe(code());
    expect(code({ layers: [], reactions: [] })).toBe(code());
  });
});

describe('reactions', () => {
  const pairs = REACTION_TRIGGERS.flatMap((w) => REACTION_ACTIONS.map((d) => [w.id, d.id] as const));

  it('every trigger with every action is valid and different', () => {
    const seen = new Set<string>();
    for (const [when, action] of pairs) {
      const config = { ...BASE, ...reacting({ when, do: action, style: 'fire' }) };
      expect(validateAST(buildAST(config)).errors, `${when} ${action}`).toEqual([]);
      seen.add(generateStyleCode(config, { comments: false }));
    }
    expect(seen.size).toBe(pairs.length);
  });

  it.each(REACTION_TRIGGERS.filter((w) => w.amount))('$id follows its amount', ({ id, amount }) => {
    expect(code(reacting({ when: id, amount: amount!.min }))).not.toBe(code(reacting({ when: id, amount: amount!.max })));
  });

  it.each(REACTION_TRIGGERS.filter((w) => w.gradual))('$id can grow', ({ id }) => {
    expect(code(reacting({ when: id, gradual: true }))).not.toBe(code(reacting({ when: id })));
  });

  it.each<Partial<Reaction>>([
    { place: 'all' }, { place: 'new' }, { at: 90 }, { size: 80 }, { strength: 20 }, { holdMs: 900 }, { fadeMs: 90 },
    { while: 'down' }, { color: WHITE },
  ])('%o changes the code', (extra) => {
    expect(code(reacting(extra))).not.toBe(code(reacting({})));
  });

  it('leaves switched off ones out', () => {
    expect(code(reacting({ off: true }))).toBe(code());
  });

  it('survives broken data from a file or link', () => {
    const junk = [null, 5, {}, { when: 'nope', do: 'color' }, { when: 'clash', do: 'color', color: 'red', at: NaN, size: '9', fadeMs: 0 }];
    const config = { ...BASE, layers: junk, reactions: junk } as unknown as BladeConfig;
    expect(validateAST(buildAST(config)).errors).toEqual([]);
    expect(generateStyleCode(config, { comments: false })).not.toMatch(/NaN|undefined/);
  });
});
