// The pace of an ignition or retraction: what is exported, what it shows and
// how it is read back.
import { alphaOf, CLEAR, EffectManager, evaluateTemplateString, PROFFIE_MAX } from '@kyberstation/template-eval';
import type { BladeState, Transition } from '@kyberstation/template-eval';
import { describe, expect, it, vi } from 'vitest';
import { BladeEngine } from '../../engine/src/BladeEngine';
import { createEasingFunction, EASING_PRESETS } from '../../engine/src/easing';
import { paceFor } from '../../engine/src/ignition/index';
import {
  BUILT, CUSTOM_CURVE, DEFAULT_CURVE, generateStyleCode, OLDER_PACES, PACES, paceAt, paceOf, parseStyleCode,
  reconstructConfig, SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS, takesPace, TRANSITION_MAPPINGS, validateStyleCode,
} from '../src/index.js';
import type { BladeConfig, CurvePoints, Easing } from '../src/index.js';

const BASE = {
  baseColor: { r: 0, g: 0, b: 255 }, clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 }, blastColor: { r: 255, g: 255, b: 255 },
  style: 'gradient', ignition: 'standard', retraction: 'standard',
  ignitionMs: 1000, retractionMs: 1000, shimmer: 0, ledCount: 132,
} as BladeConfig;
type Direction = 'ignition' | 'retraction';
const DIRECTIONS: readonly Direction[] = ['ignition', 'retraction'];
const idsOf = (kind: Direction) =>
  [...new Set([...TRANSITION_MAPPINGS.filter((m) => m.kind === kind || m.kind === 'both').map((m) => m.id), BUILT])];
const paced = (kind: Direction) => idsOf(kind).filter((id) => takesPace(id, kind).any);
const preset = (name: string): Easing => ({ type: 'preset', name });
const NAMES = [...PACES.map((p) => p.id), ...Object.keys(OLDER_PACES)];
/** Handles from an even S to one no power can follow. */
const CURVES: readonly CurvePoints[] = [DEFAULT_CURVE, [0.42, 0, 0.58, 1], [0, 0.6, 1, 0.4], [1, 0, 0, 1], [0.1, 0.9, 0.2, 1]];

const code = (extra: object, options = {}) =>
  generateStyleCode({ ...BASE, ...extra } as BladeConfig, { comments: false, minified: true, ...options }).replace(/\s/g, '');
/** The transitions of `InOutTrL<ignition, retraction>`. */
function onOff(text: string): [string, string] {
  const start = text.indexOf('InOutTrL<') + 9;
  let [depth, split] = [0, 0];
  for (let i = start; ; i++) {
    if (text[i] === '<') depth++;
    else if (text[i] === '>' && --depth < 0) return [text.slice(start, split), text.slice(split + 1, i)];
    else if (text[i] === ',' && depth === 0) split = i;
  }
}

const LEDS = 100;
/** How much light there is at each hundredth of the time, or in as many frames as you ask for. */
function film(transitionCode: string, kind: Direction, ms = 1000, frames = 100): number[] {
  const transition = evaluateTemplateString(transitionCode) as Transition;
  const effects = new EffectManager();
  effects.triggerEffectAt(kind === 'ignition' ? 'EFFECT_IGNITION' : 'EFFECT_RETRACTION', 0, 0);
  transition.begin();
  const [a, b] = kind === 'ignition' ? [{ r: 0, g: 0, b: 0 }, CLEAR] : [CLEAR, { r: 0, g: 0, b: 0 }];
  return Array.from({ length: frames + 1 }, (_, i) => {
    const state: BladeState = {
      isOn: kind === 'ignition', numLeds: LEDS, timeMs: (i * ms) / frames, deltaMsF: ms / frames, swingSpeed: 0,
      bladeAngle: 16384, twistAngle: 16384, soundLevel: 0, batteryLevel: PROFFIE_MAX, variation: 0,
    };
    transition.run(state, effects);
    let light = 0;
    for (let led = 0; led < LEDS; led++) {
      const layer = transition.blend(a, b, led);
      light += Math.min(1, Math.max(1 - alphaOf(layer), Math.max(layer.r, layer.g, layer.b) / 255));
    }
    return light / LEDS;
  });
}

describe('at rest', () => {
  it.each(DIRECTIONS)('an even %s exports what it always has', (kind) => {
    for (const id of idsOf(kind).filter((id) => id !== CUSTOM_CURVE)) {
      const plain = code({ [kind]: id });
      expect(code({ [kind]: id, [`${kind}Easing`]: preset('linear') }), id).toBe(plain);
      expect(code({ [kind]: id, [`${kind}Curve`]: [1, 0, 0, 1] }), id).toBe(plain);
    }
  });

  it('a straight curve is the standard wipe', () => {
    expect(code({ ignition: CUSTOM_CURVE, ignitionCurve: [0.3, 0.3, 0.6, 0.6], retraction: CUSTOM_CURVE, retractionCurve: [0, 0, 1, 1] })).toBe(code({}));
  });

  it.each([null, 7, 'fast', {}, { type: 'preset' }, { type: 'preset', name: 'constructor' }, { type: 'preset', name: 'nothing' },
    { type: 'cubic-bezier' }, { type: 'cubic-bezier', controlPoints: [1, 'x', 0, 1] }])('%j is even', (easing) => {
    expect(code({ ignitionEasing: easing, retractionEasing: easing })).toBe(code({}));
    // The page shows the default curve then.
    expect(code({ ignition: CUSTOM_CURVE, ignitionCurve: easing })).toBe(code({ ignition: CUSTOM_CURVE, ignitionCurve: DEFAULT_CURVE }));
  });
});

describe('exporting', () => {
  it('bends the time', () => {
    const [on, off] = onOff(code({ ignitionEasing: preset('ease-in-quad'), retractionEasing: preset('ease-out-quart') }));
    expect(on).toBe('TrWipeX<BendTimePowX<Int<1000>,Int<65536>>>');
    expect(off).toBe('TrWipeInX<BendTimePowInvX<Int<1000>,Int<131072>>>');
    expect(onOff(code({ ignition: 'spark', ignitionEasing: preset('ease-in-out-cubic') }))[0])
      .toBe('TrWipeSparkTipX<White,BendTimePowInvX<BendTimePowX<Int<1000>,Int<108134>>,Int<208732>>>');
  });

  it('is valid for every id, pace and curve, also in edit mode and matching the sound', () => {
    const everything = { ignition: true, retraction: true, blast: true, clash: true };
    for (const kind of DIRECTIONS) {
      for (const id of [...paced(kind), CUSTOM_CURVE]) {
        const ways = id === CUSTOM_CURVE ? CURVES.map((c) => ({ [`${kind}Curve`]: c })) : NAMES.map((n) => ({ [`${kind}Easing`]: preset(n) }));
        for (const way of ways) {
          for (const [extra, options] of [[{}, {}], [{ matchSound: everything }, {}], [{}, { editMode: true }]] as const) {
            const text = code({ [kind]: id, ...way, ...extra }, options);
            expect(validateStyleCode(text).errors, `${id} ${JSON.stringify(way)}`).toEqual([]);
            expect(parseStyleCode(text).errors, `${id} ${JSON.stringify(way)}`).toEqual([]);
            // The longest is Seeds with a pace and the sound: 5 KB on the saber.
            expect(text.length, id).toBeLessThan(7000);
          }
        }
      }
    }
  });

  it('leaves no fixed time when it matches the sound', () => {
    for (const name of ['ease-in-quad', 'bounce']) {
      for (const id of paced('ignition').filter((id) => name !== 'bounce' || takesPace(id, 'ignition').bounce)) {
        const [on] = onOff(code({ ignition: id, ignitionEasing: preset(name), matchSound: { ignition: true } }));
        expect(on, id).toContain('WavLen<EFFECT_IGNITION>');
        // What is left of the set time is the fallback for a font without the sound.
        const fixed = on.replace(/Scale<IsLessThan<WavLen<EFFECT_IGNITION>,Int<100>>,(WavLen<EFFECT_IGNITION>|Mult<WavLen<EFFECT_IGNITION>,Int<\d+>>),Int<\d+>>/g, 'SOUND');
        expect(fixed.match(/Tr(Fade|Wipe|WipeIn|Delay)X?<(Int<)?\d+>/), id).toBeNull();
        expect(fixed.match(/BendTimePow(Inv)?X<Int/), id).toBeNull();
      }
    }
  });

  it('gives each of two ignitions the pace it can take', () => {
    const [on] = onOff(code({ dualModeIgnition: true, ignitionUp: 'center', ignitionDown: 'stutter', ignitionEasing: preset('ease-in-quad') }));
    expect(on).toContain('TrCenterWipeX<BendTimePowX<Int<1000>,Int<65536>>>');
    expect(on.match(/BendTimePow/g)).toHaveLength(1);
    const [bounces] = onOff(code({ dualModeIgnition: true, ignitionUp: 'spark', ignitionDown: 'standard', ignitionEasing: preset('bounce') }));
    expect(bounces).toContain('TrWipeSparkTip<White,1000>');
    expect(bounces).toContain('Trigger<EFFECT_IGNITION');
  });

  it('is shared by all phases', () => {
    const phases = [{ id: 'a', design: {} }, { id: 'b', design: { baseColor: { r: 255, g: 0, b: 0 }, style: 'stable' } }];
    const text = code({ phases, phase: 0, ignitionEasing: preset('ease-in-quad') });
    expect(text.match(/BendTimePowX<Int<1000>,Int<65536>>/g)?.length).toBeGreaterThan(0);
    expect(text).not.toContain('TrWipe<1000>');
  });
});

const easedConfig = (kind: Direction, name: string) => ({ ...BASE, [`${kind}Easing`]: preset(name) }) as BladeConfig;

it.each(DIRECTIONS)('the preview eases the %s ids that the code eases', (kind) => {
  // Your own steps and a drawn curve always run as code.
  for (const id of idsOf(kind).filter((id) => id !== BUILT && id !== CUSTOM_CURVE)) {
    for (const name of ['ease-in-quad', 'bounce']) {
      expect(paceFor(id, preset(name)) !== null, `${id} ${name}`).toBe(paceOf(easedConfig(kind, name), kind, id) !== null);
    }
  }
});

describe('what it shows', () => {
  const inParts = new Set([...SIGNATURE_IGNITIONS, ...SIGNATURE_RETRACTIONS].filter((s) => s.paced).map((s) => s.id));
  const all = DIRECTIONS.flatMap((kind) => paced(kind).map((id) => [kind, id] as const));
  const cases = all.filter(([, id]) => !inParts.has(id));

  it.each(cases)('%s %s runs the even one at the chosen pace', (kind, id) => {
    const side = kind === 'ignition' ? 0 : 1;
    const even = film(onOff(code({ [kind]: id }))[side]!, kind);
    // At its own spot in the even one, with a frame of rounding either way.
    const evenAt = (x: number) => [-1.5, 0, 1.5].map((d) => {
      const at = Math.max(0, Math.min(100, x * 100 + d));
      return even[Math.floor(at)]! + (even[Math.ceil(at)]! - even[Math.floor(at)]!) * (at % 1);
    });
    for (const name of NAMES.filter((n) => n !== 'bounce' || takesPace(id, kind).bounce)) {
      const pace = paceOf(easedConfig(kind, name), kind, id);
      const lit = film(onOff(code({ [kind]: id, [`${kind}Easing`]: preset(name) }))[side]!, kind);
      // Spaghettify is a fade of nine tenths, then dark; the time of the fade is what bends.
      const share = id === 'spaghettify' ? 0.9 : 1;
      for (let i = 2; i < 99; i++) {
        const near = evenAt(share * paceAt(pace, name === 'bounce' ? i / 100 : Math.min(1, i / 100 / share)));
        const slack = id === 'glitch' ? 0.12 : 0.025; // Glitch leaves random gaps.
        expect(lit[i], `${name} at ${i} %`).toBeGreaterThan(Math.min(...near) - slack);
        expect(lit[i], `${name} at ${i} %`).toBeLessThan(Math.max(...near) + slack);
      }
    }
  });

  // These jump and blink, so a frame early or late can be all the light there
  // is. Small frames, because each part of a TrConcat starts a frame late.
  const SLACK: Record<string, number> = {
    'stone-drop': 0.2, supernova: 0.13, // A ring crosses at one speed; only its light can be bent.
  };
  it.each(all.filter(([, id]) => inParts.has(id)))('%s %s runs each of its parts at the chosen pace', (kind, id) => {
    const FRAMES = 800;
    const own = (extra: object) => film(onOff(code({ [kind]: id, [`${kind}Ms`]: 8000, ...extra }))[kind === 'ignition' ? 0 : 1]!, kind, 8000, FRAMES);
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.4);
    const even = own({});
    for (const name of ['ease-in-quad', 'ease-out-quart', 'ease-in-out-quart', 'elastic']) {
      const pace = paceOf(easedConfig(kind, name), kind, id);
      const lit = own({ [`${kind}Easing`]: preset(name) });
      const share = (i: number) => FRAMES * paceAt(pace, Math.max(0, Math.min(1, i / FRAMES)));
      for (let i = 10; i < FRAMES - 10; i++) {
        const near = even.slice(Math.max(0, Math.floor(share(i - 8)) - 8), Math.ceil(share(i + 8)) + 9);
        const slack = SLACK[id] ?? 0.07;
        expect(lit[i], `${name} at frame ${i}`).toBeGreaterThan(Math.min(...near) - slack);
        expect(lit[i], `${name} at frame ${i}`).toBeLessThan(Math.max(...near) + slack);
      }
    }
    random.mockRestore();
  });

  it.each(CURVES)('a curve drawn as %j, %j, %j, %j', (...curve) => {
    const wanted = createEasingFunction({ type: 'cubic-bezier', controlPoints: curve });
    const [on, off] = onOff(code({ ignition: CUSTOM_CURVE, ignitionCurve: curve, retraction: CUSTOM_CURVE, retractionCurve: curve }));
    const [lit, out] = [film(on, 'ignition'), film(off, 'retraction')];
    for (let i = 5; i <= 95; i++) {
      // A steep curve is a lot higher one frame later.
      const [low, high] = [wanted(i / 100 - 0.015) - 0.05, wanted(i / 100 + 0.015) + 0.05];
      for (const done of [lit[i]!, 1 - out[i]!]) {
        expect(done, `${i} %`).toBeGreaterThan(low);
        expect(done, `${i} %`).toBeLessThan(high);
      }
    }
  });

  it.each([
    ['at the set time', {}, 1000],
    ['as long as the sound', { matchSound: { ignition: true, retraction: true } }, 2000],
  ])('in the editor, %s', (_, extra, ms) => {
    const curve: CurvePoints = [0.9, 0.1, 0.9, 0.3];
    const design = { ...BASE, style: 'stable', ignitionEasing: preset('bounce'), retraction: CUSTOM_CURVE, retractionCurve: curve, ...extra } as BladeConfig;
    const engine = new BladeEngine();
    engine.setPreviewTemplate(generateStyleCode(design));
    engine.soundLengths = { ignition: 2000, retraction: 2000 };
    const config = design as unknown as Parameters<BladeEngine['update']>[1];
    const play = (over: string) => {
      const lit: number[] = [];
      while (engine.state !== over && lit.length < 300) {
        engine.update(ms / 100, config);
        const px = engine.getPixels();
        lit.push(Array.from({ length: 132 }, (_, i) => px[i * 3 + 2]!).filter((b) => b > 100).length / 132);
      }
      return lit;
    };
    engine.ignite(config);
    const on = play('on');
    engine.retract();
    const off = play('off');
    const [bounce, drawn] = [paceOf(design, 'ignition', 'standard'), paceOf(design, 'retraction', CUSTOM_CURVE)];
    for (const [film, done] of [[on, (x: number) => paceAt(bounce, x)], [off, (x: number) => 1 - paceAt(drawn, x)]] as const) {
      expect(Math.abs(film.length - 100)).toBeLessThan(4);
      for (let i = 10; i < 96; i += 5) {
        const near = [i - 1, i, i + 1, i + 2].map((k) => done(Math.min(1, k / 100)));
        expect(film[i]!, `${i} %`).toBeGreaterThan(Math.min(...near) - 0.03);
        expect(film[i]!, `${i} %`).toBeLessThan(Math.max(...near) + 0.03);
      }
    }
  });

  it('is the curve the masks use, within a few percent', () => {
    for (const name of NAMES) {
      const pace = paceOf(easedConfig('ignition', name), 'ignition', 'standard');
      const off = Math.max(...Array.from({ length: 101 }, (_, i) =>
        Math.abs(paceAt(pace, i / 100) - Math.max(0, EASING_PRESETS[name]!(i / 100)))));
      expect(off, name).toBeLessThan(name === 'elastic' ? 0.1 : /quad|cubic|quart/.test(name) && !name.includes('in-out') ? 0.001 : 0.03);
    }
    for (let i = 0; i < 81; i++) {
      const curve = [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9) % 3, Math.floor(i / 27)].map((x) => x / 2) as CurvePoints;
      const wanted = createEasingFunction({ type: 'cubic-bezier', controlPoints: curve });
      const pace = paceOf({ ...BASE, ignitionCurve: curve }, 'ignition', CUSTOM_CURVE);
      const off = Math.max(...Array.from({ length: 39 }, (_, k) => Math.abs(paceAt(pace, (k + 1) / 40) - wanted((k + 1) / 40))));
      expect(off, curve.join()).toBeLessThan(0.05);
    }
  });
});

describe('reading it back', () => {
  const read = (extra: object) => reconstructConfig(parseStyleCode(code(extra)).ast!);
  /** The id an even one is read as: several export the same code. */
  const readAs = (kind: Direction, id: string) => read({ [kind]: id })[kind];

  it.each(DIRECTIONS)('%s: the same pace, for every id that takes one', (kind) => {
    // Drip Up is a plain fade, which no ignition is read from (synthetic.test.ts).
    for (const id of paced(kind).filter((id) => id !== 'drip-up')) {
      for (const name of NAMES.filter((n) => n !== 'linear' && (n !== 'bounce' || takesPace(id, kind).bounce))) {
        const found = read({ [kind]: id, [`${kind}Easing`]: preset(name) });
        expect(found[`${kind}Easing`], `${id} ${name}`).toEqual(preset(name));
        expect(found[`${kind}Ms`], `${id} ${name}`).toBe(id === 'spaghettify' && name !== 'bounce' ? read({ [kind]: id })[`${kind}Ms`] : 1000);
        // A bounce moves the light itself, so it reads as the plainest of its shape.
        if (name !== 'bounce') expect(found[kind], `${id} ${name}`).toBe(readAs(kind, id));
        expect(found.warnings.join(), `${id} ${name}`).not.toContain('Tr*X');
      }
    }
  });

  it.each(CURVES)('a drawn curve, %j, %j, %j, %j', (...curve) => {
    const found = read({ ignition: CUSTOM_CURVE, ignitionCurve: curve, retraction: CUSTOM_CURVE, retractionCurve: curve });
    expect([found.ignition, found.retraction, found.ignitionMs]).toEqual([CUSTOM_CURVE, CUSTOM_CURVE, 1000]);
    const wanted = createEasingFunction({ type: 'cubic-bezier', controlPoints: curve });
    for (const points of [found.ignitionCurve!, found.retractionCurve!]) {
      const got = createEasingFunction({ type: 'cubic-bezier', controlPoints: points });
      for (let i = 1; i < 20; i++) expect(Math.abs(got(i / 20) - wanted(i / 20))).toBeLessThan(0.08);
    }
  });

  it('takes the time from inside a pace it cannot place', () => {
    expect(read({ ignition: 'drip-up', ignitionEasing: preset('ease-in-quad') }).ignitionMs).toBe(1000);
  });

  it('says nothing of an even one', () => {
    expect(Object.keys(read({}))).not.toEqual(expect.arrayContaining(['ignitionEasing']));
    expect(read({ ignition: 'spring' })).toMatchObject({ ignition: 'spring' });
    expect(read({ ignition: 'spring' }).ignitionEasing).toBeUndefined();
  });
});

it('the names are the ones designs have always used', () => {
  expect([...NAMES].sort()).toEqual(Object.keys(EASING_PRESETS).sort());
});
