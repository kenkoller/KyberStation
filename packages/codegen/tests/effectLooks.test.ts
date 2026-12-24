import { describe, expect, it } from 'vitest';
import { EffectManager, PROFFIE_MAX, evaluateTemplateString } from '@kyberstation/template-eval';
import {
  buildAST, DEFAULT_SWING_COLOR, EFFECT_LOOKS, emitCode, generateStyleCode, LOOK_EFFECTS, lookSettings, PLAIN_LOOKS, REACTION_ACTIONS,
  validateAST, type BladeConfig, type EffectLook, type LookEffect, type Reaction, type RGB, type StyleNode,
} from '../src/index.js';
import { REACTION_LOOKS } from '../src/effectLooks.js';

const LEDS = 144;
const BASE: BladeConfig = {
  baseColor: { r: 0, g: 90, b: 255 }, clashColor: { r: 255, g: 250, b: 240 }, lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 160, b: 0 }, style: 'stable', ignition: 'standard', retraction: 'standard',
  ignitionMs: 300, retractionMs: 500, shimmer: 0, ledCount: LEDS,
};
const code = (extra: Partial<BladeConfig> = {}) => generateStyleCode({ ...BASE, ...extra }, { comments: false });
const valuesAt = (look: EffectLook, at: 'min' | 'max' | 'default') => Object.fromEntries(look.sliders.map((s) => [s.id, s[at]]));
const withLook = (effect: LookEffect, id: string, settings?: Record<string, number>): Partial<BladeConfig> => ({
  effectLooks: { [effect]: id }, ...(settings ? { effectLookSettings: { [effect]: settings } } : {}),
});
const ALL = LOOK_EFFECTS.flatMap((effect) => EFFECT_LOOKS[effect].map((look) => [effect, look.id, look] as const));
const walk = (node: StyleNode, visit: (n: StyleNode) => void) => {
  visit(node);
  node.args.forEach((x) => walk(x, visit));
};

describe('the catalog', () => {
  it('has a real choice for every effect', () => {
    const least = { clash: 8, blast: 6, stab: 4, force: 4, lockup: 5, drag: 4, melt: 4, lightning: 5, swing: 8 };
    for (const effect of LOOK_EFFECTS) expect(EFFECT_LOOKS[effect].length, effect).toBeGreaterThanOrEqual(least[effect]);
    expect(Object.keys(PLAIN_LOOKS).sort()).toEqual([...LOOK_EFFECTS].sort());
  });

  it.each(ALL)('%s %s: its own id, a line of text, one to three sliders', (effect, id, look) => {
    expect(EFFECT_LOOKS[effect].filter((x) => x.id === id || x.label === look.label)).toHaveLength(1);
    expect(look.about).toMatch(/^[A-Z].*\.$/);
    expect(`${look.label} ${look.about}`).not.toMatch(/[—–]/);
    expect(look.sliders.length).toBeGreaterThanOrEqual(1);
    expect(look.sliders.length).toBeLessThanOrEqual(3);
    for (const s of look.sliders) {
      expect(s.min).toBeLessThan(s.max);
      expect(s.default).toBeGreaterThanOrEqual(s.min);
      expect(s.default).toBeLessThanOrEqual(s.max);
    }
  });
});

describe('the code', () => {
  it('stays the same without a look, and with one nobody knows', () => {
    const junk = [{}, null, 5, 'fracture', { clash: 'nope', swing: 7, lockup: null, other: 'fracture' }];
    for (const effectLooks of junk) expect(code({ effectLooks } as unknown as Partial<BladeConfig>)).toBe(code());
    // Neither do leftover sliders and colors matter while no look uses them.
    expect(code({ effectLookSettings: { clash: { reach: 20 } }, forceColor: BASE.blastColor, swingLookColor: BASE.blastColor })).toBe(code());
  });

  it('is different for every look', () => {
    expect(new Set([code(), ...ALL.map(([effect, id]) => code(withLook(effect, id)))]).size).toBe(ALL.length + 1);
  });

  it.each(ALL)('%s %s is valid at both ends of its sliders, and each slider does something', (effect, id, look) => {
    for (const at of ['min', 'default', 'max'] as const) {
      const config = { ...BASE, ...withLook(effect, id, valuesAt(look, at)) };
      expect(validateAST(buildAST(config)).errors, at).toEqual([]);
      expect(generateStyleCode(config, { comments: false })).not.toMatch(/NaN|undefined|Infinity/);
    }
    expect(code(withLook(effect, id, valuesAt(look, 'default')))).toBe(code(withLook(effect, id)));
    for (const s of look.sliders) {
      expect(code(withLook(effect, id, { [s.id]: s.min })), s.id).not.toBe(code(withLook(effect, id, { [s.id]: s.max })));
    }
  });

  /** A counter that starts over at a sixteenth, or one that turns around there. */
  const staysInSixteenth = (x: StyleNode): boolean => {
    const limit = (n: StyleNode) => (n.name === 'ModF' ? Number(n.args[1]!.args[0]!.name) : Infinity);
    const turns = x.name === 'Scale' && x.args[0]!.name === 'IsLessThan' ? x.args[0]! : null;
    return limit(x) <= 2048 || (turns !== null && limit(turns.args[0]!) === 4096 && Number(turns.args[1]!.args[0]!.name) === 2048);
  };

  it.each(ALL)('%s %s keeps clear of what goes wrong on a real saber', (effect, id, look) => {
    const number = (n: StyleNode) => Number(n.type === 'integer' ? n.name : n.name === 'Int' ? n.args[0]!.name : NaN);
    for (const at of ['min', 'default', 'max'] as const) {
      walk(buildAST({ ...BASE, ...withLook(effect, id, valuesAt(look, at)) }), (n) => {
        // Reads memory ProffieOS never set.
        if (n.name === 'EffectPosition') expect(n.args).toHaveLength(0);
        // ProffieOS 7.12 has no Mult of three.
        if (n.name === 'Mult') expect(n.args).toHaveLength(2);
        // Doesn't compile around a SingleValueAdapter.
        if (n.name === 'ClampF') expect(['BladeAngle', 'SwingSpeed', 'NoisySoundLevelCompat']).not.toContain(n.args[0]!.name);
        if (n.name !== 'Scale') return;
        const [x, a, b] = [n.args[0]!, number(n.args[1]!), number(n.args[2]!)];
        const range = x.name === 'Subtract' && x.args[0]!.name === 'ClampF' ? number(x.args[0]!.args[2]!) - number(x.args[0]!.args[1]!)
          : staysInSixteenth(x) ? 2048 : 32768;
        if (![a, b, range].every(Number.isFinite)) return;
        // It multiplies in 32 bits, and one step below zero opacity shows as a wrong color.
        expect(Math.abs((b - a) * range)).toBeLessThan(2 ** 31);
        if (range === 32768 || range === 2048) return;
        const end = Math.floor((range * (b - a)) / 32768) + a;
        expect(end < 0 && end > -200, `${end} at the end`).toBe(false);
      });
    }
  });

  it('uses the colors', () => {
    const blue = { r: 1, g: 2, b: 250 };
    const fields: Record<LookEffect, keyof BladeConfig> = {
      clash: 'clashColor', blast: 'blastColor', stab: 'clashColor', force: 'forceColor', lockup: 'lockupColor', drag: 'dragColor',
      melt: 'meltColor', lightning: 'lightningColor', swing: 'swingLookColor',
    };
    const without: string[] = [];
    for (const [effect, id] of ALL) {
      const look = withLook(effect, id);
      if (code({ ...look, [fields[effect]]: blue }) === code(look)) without.push(`${effect} ${id}`);
    }
    expect(without).toEqual([]);
    expect(code({ ...withLook('swing', 'afterimage'), swingLookColor: DEFAULT_SWING_COLOR })).toBe(code(withLook('swing', 'afterimage')));
  });

  it('puts a lockup and a blast where you chose, except looks that run along the blade', () => {
    for (const effect of ['lockup', 'blast'] as const) {
      for (const look of EFFECT_LOOKS[effect]) {
        const at = (x: number) => code({ ...withLook(effect, look.id), [`${effect}Position`]: x });
        expect(at(0.2) === at(0.8), look.id).toBe(look.noPlace === true);
      }
    }
  });

  it('keeps the colors changeable on the saber', () => {
    const editable = (config: Partial<BladeConfig>) => new Set(
      [...emitCode(buildAST({ ...BASE, ...config }, { editMode: true })).matchAll(/RgbArg<\s*(\w+)/g)].map((m) => m[1]),
    );
    const args = { clash: 'CLASH_COLOR_ARG', blast: 'BLAST_COLOR_ARG', stab: 'STAB_COLOR_ARG', lockup: 'LOCKUP_COLOR_ARG', drag: 'DRAG_COLOR_ARG', lightning: 'LB_COLOR_ARG' } as const;
    for (const [effect, arg] of Object.entries(args)) {
      for (const look of EFFECT_LOOKS[effect as LookEffect]) expect(editable(withLook(effect as LookEffect, look.id)), look.id).toContain(arg);
    }
  });

  it('keeps broken slider values within their limits', () => {
    const look = EFFECT_LOOKS.clash[0]!;
    const [first] = look.sliders;
    expect(lookSettings(look, null)).toEqual(valuesAt(look, 'default'));
    expect(lookSettings(look, { [first!.id]: 1e9 })[first!.id]).toBe(first!.max);
    expect(lookSettings(look, { [first!.id]: '12', other: 4 })).toEqual(valuesAt(look, 'default'));
  });
});

// ─── What the blade does ───

interface Input { swing?: number; angle?: number; clash?: number; blast?: boolean; lockup?: string }

/** Every LED for each 10 ms frame, on a blade that is one still color otherwise. */
function play(extra: Partial<BladeConfig>, ms: number, script: (t: number) => Input): RGB[][] {
  const { r, g, b } = BASE.baseColor;
  const layers = buildAST({ ...BASE, ...extra }).args[0]!;
  const still = { ...layers, args: [{ type: 'raw', name: `Rgb<${r},${g},${b}>`, args: [] } as StyleNode, ...layers.args.slice(1)] };
  const style = evaluateTemplateString(emitCode(still, { minified: true }));
  const effects = new EffectManager();
  effects.triggerEffectAt('EFFECT_IGNITION', 0);
  const frames: RGB[][] = [];
  for (let t = 0; t <= ms; t += 10) {
    const { swing = 0, angle = 0, clash, blast, lockup } = script(t);
    if (clash) {
      effects.clashStrength = clash;
      effects.triggerEffectAt('EFFECT_CLASH', t);
    }
    if (blast) effects.triggerEffectAt('EFFECT_BLAST', t);
    effects.lockupType = lockup ?? 'LOCKUP_NONE';
    style.run({
      isOn: true, numLeds: LEDS, timeMs: t, deltaMsF: 10, swingSpeed: swing * PROFFIE_MAX, bladeAngle: ((angle + 1) / 2) * PROFFIE_MAX,
      twistAngle: PROFFIE_MAX / 2, soundLevel: 0, batteryLevel: PROFFIE_MAX, variation: 0,
    }, effects);
    frames.push(Array.from({ length: LEDS }, (_, led) => ({ ...style.getColor(led) })));
  }
  return frames;
}
/** Part of the blade that doesn't have the plain color. */
const changed = (frame: RGB[]) =>
  frame.filter((c) => Math.abs(c.r - BASE.baseColor.r) + Math.abs(c.g - BASE.baseColor.g) + Math.abs(c.b - BASE.baseColor.b) > 24).length / LEDS;
const at = (frames: RGB[][], ms: number) => frames[ms / 10]!;
const most = (frames: RGB[][], from: number, to: number) => Math.max(...frames.slice(from / 10, to / 10).map(changed));

describe('the blade', () => {
  it.each(ALL.filter(([effect]) => effect === 'clash' || effect === 'blast'))('%s %s shows and is gone in the end', (effect, id) => {
    const frames = play(withLook(effect, id), 12000, (t) => (t === 500 ? (effect === 'clash' ? { clash: 10 } : { blast: true }) : {}));
    expect(changed(at(frames, 490))).toBe(0);
    expect(most(frames, 500, 3000)).toBeGreaterThan(0.02);
    expect(changed(at(frames, 12000))).toBe(0);
  });

  it('a harder hit cracks further, and the crack heals', () => {
    const crack = (clash: number) => play(withLook('clash', 'fracture'), 6000, (t) => (t === 500 ? { clash } : {}));
    const [tap, blow] = [crack(2), crack(14)];
    expect(most(blow, 700, 1500)).toBeGreaterThan(most(tap, 700, 1500) * 1.5);
    expect(changed(at(blow, 2800))).toBeLessThan(most(blow, 700, 1500));
    expect(changed(at(blow, 6000))).toBe(0);
  });

  it('counts blocked shots, and forgets them', () => {
    const frames = play(withLook('blast', 'tally'), 20000, (t) => ({ blast: [500, 1500, 2500].includes(t) }));
    const [one, two, three] = [1400, 2400, 3400].map((ms) => changed(at(frames, ms)));
    expect(two).toBeGreaterThan(one!);
    expect(three).toBeGreaterThan(two!);
    expect(changed(at(frames, 20000))).toBe(0);
  });

  it('heat spreads the longer a lockup is held, and vents after it', () => {
    const frames = play(withLook('lockup', 'heat', { build: 4 }), 12000, (t) => (t >= 500 && t < 5500 ? { lockup: 'LOCKUP_NORMAL' } : {}));
    expect(changed(at(frames, 5000))).toBeGreaterThan(changed(at(frames, 1200)) + 0.1);
    expect(most(frames, 5550, 6500)).toBeGreaterThan(0.05);
    expect(changed(at(frames, 12000))).toBe(0);
  });

  it('raising the blade pushes lightning back', () => {
    const reach = (angle: number) => {
      const frames = play(withLook('lightning', 'crawl'), 6000, (t) => (t >= 500 ? { lockup: 'LOCKUP_LIGHTNING_BLOCK', angle } : { angle }));
      return frames.slice(400).reduce((sum, f) => sum + changed(f), 0);
    };
    expect(reach(0.8)).toBeLessThan(reach(-0.4) * 0.8);
  });

  it.each(EFFECT_LOOKS.swing.map((x) => x.id))('swing %s: nothing at rest, something in a fast swing, and it ends', (id) => {
    const frames = play(withLook('swing', id), 12000, (t) => (t >= 1000 && t < 1600 ? { swing: Math.sin(((t - 1000) / 600) * Math.PI) } : {}));
    expect(most(frames, 500, 990)).toBe(0);
    expect(most(frames, 1000, 2600)).toBeGreaterThan(0.05);
    expect(changed(at(frames, 12000))).toBe(0);
  });
});

describe('looks as reactions', () => {
  const reaction: Reaction = { id: 'r', when: 'swing', do: 'crack', color: { r: 255, g: 0, b: 0 }, place: 'spot', at: 50, size: 60, strength: 80, holdMs: 200, fadeMs: 900 };
  const looks = REACTION_ACTIONS.filter((a) => a.look);

  it('come from the catalog', () => {
    expect(looks.map((a) => a.id).sort()).toEqual(Object.keys(REACTION_LOOKS).sort());
    for (const [effect, id] of Object.values(REACTION_LOOKS)) expect(EFFECT_LOOKS[effect].map((x) => x.id)).toContain(id);
  });

  it.each(looks)('$id: the shown controls work, hidden ones change nothing', ({ id, place, strength, oneSize }) => {
    const with_ = (extra: Partial<Reaction>) => code({ reactions: [{ ...reaction, do: id, ...extra }] });
    expect(with_({ fadeMs: 4000 })).not.toBe(with_({}));
    expect(with_({ color: { r: 0, g: 255, b: 0 } })).not.toBe(with_({}));
    expect(with_({ at: 10 }) !== with_({})).toBe(place === true);
    expect(with_({ strength: 20 }) !== with_({})).toBe(strength === true);
    expect(with_({ size: 20 }) !== with_({})).toBe(place === true && !oneSize);
    expect(with_({ gradual: true })).toBe(with_({}));
    // Strength left at zero by another action must not hide it.
    expect(with_({ strength: 0 }) === code()).toBe(strength === true);
  });
});
