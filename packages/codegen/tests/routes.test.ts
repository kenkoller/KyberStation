// ─── Routes stay live in the exported code ───

import { describe, it, expect } from 'vitest';
import { EffectManager, PROFFIE_MAX, evaluateTemplateString } from '@kyberstation/template-eval';
import {
  buildAST,
  describeRoutes,
  emitCode,
  generateStyleCode,
  validateAST,
  whatRouteNeeds,
  whyNotLive,
  whySourceNotLive,
  ROUTE_EVENTS,
  ROUTE_SLIDERS,
  ROUTE_SOURCES,
} from '../src/index.js';
import type { BladeConfig, Route, RouteExpression } from '../src/index.js';

const design = (extra: Partial<BladeConfig> = {}, ...routes: Partial<Route>[]): BladeConfig =>
  ({
    baseColor: { r: 0, g: 100, b: 200 },
    clashColor: { r: 255, g: 255, b: 255 },
    lockupColor: { r: 255, g: 200, b: 50 },
    blastColor: { r: 255, g: 255, b: 200 },
    // Stands still, so anything that moves is the route.
    style: 'gradient',
    ignition: 'standard',
    retraction: 'standard',
    ignitionMs: 300,
    retractionMs: 500,
    shimmer: 0,
    ledCount: 144,
    ...extra,
    ...(routes.length > 0
      ? {
          modulation: {
            version: 1,
            bindings: routes.map((r, i) => ({
              id: `r${i}`, source: 'swing', expression: null, target: 'emitterFlare', combinator: 'add', amount: 1, ...r,
            })),
          },
        }
      : {}),
  }) as BladeConfig;

const codeOf = (config: BladeConfig) => generateStyleCode(config, { comments: false });

/** Everything on that a slider needs before it shows. */
const ALL_ON: Partial<BladeConfig> = {
  noiseIntensity: 60, colorBrightnessWave: 60, colorFlickerRate: 60, motionSwingBrighten: 60, emitterFlare: 60,
  blendSecondaryStyle: 'pulse', blendSecondaryAmount: 40, tipColor: { r: 255, g: 0, b: 0 }, tipLength: 20,
};

const { literal, variable, binary, call } = {
  literal: (value: number): RouteExpression => ({ kind: 'literal', value }),
  variable: (id: string): RouteExpression => ({ kind: 'var', id }),
  binary: (op: '+' | '-' | '*' | '/', lhs: RouteExpression, rhs: RouteExpression): RouteExpression => ({ kind: 'binary', op, lhs, rhs }),
  call: (fn: string, ...args: RouteExpression[]) => ({ kind: 'call', fn, args }) as RouteExpression,
};

describe('every source drives every slider', () => {
  for (const source of Object.keys(ROUTE_SOURCES)) {
    it(source, () => {
      for (const [target, slider] of Object.entries(ROUTE_SLIDERS)) {
        const label = `${source} to ${target}`;
        const extra = { ...ALL_ON, [target]: slider.min };
        const routed = design(extra, { source, target });
        const checked = validateAST(buildAST(routed));
        expect(checked.errors, label).toEqual([]);
        expect(checked.warnings, label).toEqual([]);
        // Not the slider at either end, which is what a frozen route gives.
        expect(codeOf(routed), label).not.toBe(codeOf(design(extra)));
        expect(codeOf(routed), label).not.toBe(codeOf(design({ ...extra, [target]: slider.max })));
        expect(describeRoutes(routed), label).toMatchObject([{ live: true }]);
      }
    });
  }

  it('adds the layer when the slider itself is at 0', () => {
    for (const target of ['shimmer', 'noiseIntensity', 'emitterFlare', 'colorBrightnessWave', 'motionAngleInfluence']) {
      expect(codeOf(design({}, { target })), target).toContain('SwingSpeed<400>');
    }
  });
});

interface Moment {
  swing?: number;
  angle?: number;
  twist?: number;
  sound?: number;
  battery?: number;
  lockup?: 'LOCKUP_NORMAL' | 'LOCKUP_LIGHTNING_BLOCK';
  effect?: string;
}

/** How much light the first LED puts out, every 10 ms. */
function play(config: BladeConfig, ms: number, script: (t: number) => Moment): number[] {
  // Only the style and the flare on it: a clash or blast lights the blade itself.
  const layers = buildAST(config).args[0]!;
  const shown = layers.args.slice(0, layers.args[1]!.name === 'AlphaL' ? 2 : 1);
  const blade = evaluateTemplateString(emitCode({ ...layers, args: shown }, { minified: true }));
  const effects = new EffectManager();
  effects.triggerEffectAt('EFFECT_IGNITION', 0);
  const light: number[] = [];
  for (let t = 0; t <= ms; t += 10) {
    const now = script(t);
    if (now.effect) effects.triggerEffectAt(now.effect, t);
    effects.lockupType = now.lockup ?? 'LOCKUP_NONE';
    blade.run(
      {
        isOn: true,
        numLeds: 144,
        timeMs: t,
        deltaMsF: 10,
        swingSpeed: (now.swing ?? 0) * PROFFIE_MAX,
        bladeAngle: (now.angle ?? 0) * PROFFIE_MAX,
        twistAngle: (((now.twist ?? 0) + 1) / 2) * PROFFIE_MAX,
        soundLevel: (now.sound ?? 0) * PROFFIE_MAX,
        batteryLevel: (now.battery ?? 1) * PROFFIE_MAX,
        variation: 0,
      },
      effects,
    );
    const { r, g, b } = blade.getColor(0);
    light.push(r + g + b);
  }
  return light;
}

const flare = (route: Partial<Route>, extra: Partial<BladeConfig> = {}) => design({ emitterFlareWidth: 50, ...extra }, route);
const REST = play(design({ emitterFlareWidth: 50 }), 0, () => ({}))[0]!;
/** Share of the time the flare was clearly up. */
const lit = (light: number[]) => light.filter((l) => l > REST + 30).length / light.length;

describe('sources react to what they say', () => {
  const STILL = () => ({});
  it.each([
    ['swing', () => ({ swing: 1 })],
    ['angle', () => ({ angle: 1 })],
    ['twist', () => ({ twist: 0.5 })],
    ['battery', () => ({ battery: 1 })],
  ] as Array<[string, () => Moment]>)('%s', (source, moment) => {
    expect(lit(play(flare({ source }), 1000, moment))).toBeGreaterThan(0.8);
    expect(lit(play(flare({ source }), 1000, () => ({ battery: 0 })))).toBeLessThan(0.01);
  });

  it('sound is stronger when it is loud', () => {
    const mean = (sound: number) => {
      const light = play(flare({ source: 'sound' }), 3000, () => ({ sound }));
      return light.reduce((a, b) => a + b, 0) / light.length;
    };
    expect(mean(1)).toBeGreaterThan(mean(0) + 10);
  });

  it('half a swing fills a doubled swing', () => {
    const twice = call('clamp', binary('*', variable('swing'), literal(2)), literal(0), literal(1));
    const at = (swing: number) => play(flare({ source: null, expression: twice }), 200, () => ({ swing })).at(-1)!;
    expect(at(1)).toBe(at(0.5));
    expect(at(0.25)).toBeLessThan(at(0.5) - 20);
  });

  it('time rises and falls by itself', () => {
    const light = play(flare({ source: 'time' }), 10000, STILL);
    expect(lit(light)).toBeGreaterThan(0.2);
    expect(lit(light)).toBeLessThan(0.95);
  });

  it.each([
    ['clash', 'EFFECT_CLASH'],
    ['gesture-clash', 'EFFECT_CLASH'],
    ['gesture-stab', 'EFFECT_STAB'],
    ['aux-click', 'EFFECT_BLAST'],
  ])('%s fades over more than one frame, then ends', (source, effect) => {
    const light = play(flare({ source }), 2000, (t) => (t === 1000 ? { effect } : {}));
    expect(lit(light.slice(0, 100))).toBe(0);
    expect(lit(light.slice(100, 130))).toBeGreaterThan(0.8);
    expect(lit(light.slice(170))).toBe(0);
  });

  it('two and three blocks in a row need two and three', () => {
    const blocks = (count: number) => (t: number) => (t >= 1000 && (t - 1000) % 300 === 0 && (t - 1000) / 300 < count ? { effect: 'EFFECT_BLAST' } : {});
    const two = flare({ source: 'aux-double-click' });
    const three = flare({ source: 'aux-click', triggerEvent: 'triple-click' });
    expect(lit(play(two, 2500, blocks(1)))).toBe(0);
    expect(lit(play(two, 2500, blocks(2)))).toBeGreaterThan(0);
    expect(lit(play(three, 2500, blocks(2)))).toBe(0);
    expect(lit(play(three, 2500, blocks(3)))).toBeGreaterThan(0);
    // Too far apart to count as a row.
    expect(lit(play(two, 5000, (t) => (t === 1000 || t === 3000 ? { effect: 'EFFECT_BLAST' } : {})))).toBe(0);
  });

  it('a lockup holds it up, a lightning block only its own', () => {
    const held = (lockup: Moment['lockup']) => (t: number) => (t > 500 && t < 1500 ? { lockup } : {});
    expect(lit(play(flare({ source: 'lockup' }), 2000, held('LOCKUP_NORMAL')))).toBeGreaterThan(0.45);
    expect(lit(play(flare({ source: 'aux-hold' }), 2000, held('LOCKUP_NORMAL')))).toBe(0);
    expect(lit(play(flare({ source: 'aux-hold' }), 2000, held('LOCKUP_LIGHTNING_BLOCK')))).toBeGreaterThan(0.45);
  });

  it('a swing start fades even if the swing goes on', () => {
    const light = play(flare({ source: 'gesture-swing' }), 3000, (t) => ({ swing: t > 1000 ? 1 : 0 }));
    expect(lit(light)).toBeGreaterThan(0.05);
    expect(lit(light.slice(200))).toBe(0);
  });

  it('a twist flick needs a quick twist, not a slow turn', () => {
    const turn = (ms: number) => (t: number) => ({ twist: 0.4 * Math.min(1, Math.max(0, (t - 500) / ms)) });
    expect(lit(play(flare({ source: 'gesture-twist' }), 3000, turn(100)))).toBeGreaterThan(0);
    expect(lit(play(flare({ source: 'gesture-twist' }), 3000, turn(2000)))).toBe(0);
  });

  it('a shake needs more than a swing', () => {
    const shake = (t: number) => ({ swing: t > 500 && t < 1700 ? Math.abs(Math.sin(((t - 500) * Math.PI) / 150)) : 0 });
    const swing = (t: number) => ({ swing: t > 500 && t < 1000 ? Math.sin(((t - 500) * Math.PI) / 500) : 0 });
    expect(lit(play(flare({ source: 'gesture-shake' }), 2500, shake))).toBeGreaterThan(0);
    expect(lit(play(flare({ source: 'gesture-shake' }), 2500, swing))).toBe(0);
  });
});

describe('events', () => {
  it.each(Object.keys(ROUTE_EVENTS))('%s gives valid live code', (triggerEvent) => {
    const routed = flare({ source: 'aux-click', triggerEvent });
    expect(validateAST(buildAST(routed)).errors).toEqual([]);
    expect(describeRoutes(routed)).toMatchObject([{ live: true }]);
  });

  it('uses only effects the usual controls send', () => {
    for (const { driver } of [...Object.values(ROUTE_SOURCES), ...Object.values(ROUTE_EVENTS)]) {
      expect(emitCode(driver(design()), { minified: true })).not.toMatch(/EFFECT_USER/);
    }
  });
});

describe('combining', () => {
  const at = (combinator: Route['combinator'], swing: number, extra: Partial<Route> = {}) =>
    play(flare({ combinator, ...extra }, { emitterFlare: 50 }), 500, () => ({ swing })).at(-1)!;
  const plain = (emitterFlare: number) => play(design({ emitterFlareWidth: 50, emitterFlare }), 0, () => ({}))[0]!;

  it.each([
    ['add', 50, 100],
    ['replace', 0, 100],
    ['multiply', 0, 50],
    ['min', 0, 50],
    ['max', 50, 100],
  ] as Array<[Route['combinator'], number, number]>)('%s goes from %i to %i', (combinator, still, full) => {
    expect(Math.abs(at(combinator, 0) - plain(still))).toBeLessThan(8);
    expect(Math.abs(at(combinator, 1) - plain(full))).toBeLessThan(8);
  });

  it('follows the order of the routes', () => {
    const add = { source: 'angle', combinator: 'add' as const };
    const cap = { source: 'swing', combinator: 'min' as const };
    expect(codeOf(design({}, add, cap))).not.toBe(codeOf(design({}, cap, add)));
  });
});

describe('base color', () => {
  it('mixes towards the color at full', () => {
    const code = codeOf(design({}, { target: 'baseColor.r', amount: 1 }));
    expect(code).toMatch(/Mix<\s*SwingSpeed<400>/);
    expect(validateAST(buildAST(design({}, { target: 'baseColor.r' }))).errors).toEqual([]);
  });

  it('one source moves all three channels in one mix', () => {
    const channels = ['r', 'g', 'b'].map((c) => ({ source: 'clash', target: `baseColor.${c}` }));
    expect(codeOf(design({}, ...channels)).match(/ClashImpactF/g)).toHaveLength(1);
  });
});

describe('formulas', () => {
  const wave = call('sin', binary('*', variable('time'), literal(0.003)));

  it('reads both ways a formula is saved', () => {
    const bare = codeOf(design({}, { source: null, expression: variable('sound') }));
    const saved = codeOf(design({}, { source: null, expression: { source: 'sound', ast: variable('sound') } }));
    expect(saved).toBe(bare);
    expect(bare).toContain('NoisySoundLevel');
  });

  it.each<[string, RouteExpression]>([
    ['a slow wave', binary('+', binary('*', wave, literal(0.5)), literal(0.5))],
    ['a heartbeat', call('abs', wave)],
    ['the faster of two', call('max', variable('swing'), variable('sound'))],
    ['twice a swing', call('clamp', binary('*', variable('swing'), literal(2)), literal(0), literal(1))],
    ['a product', binary('*', variable('swing'), call('max', variable('angle'), literal(0)))],
  ])('%s is live and valid', (_name, expression) => {
    const config = design({}, { source: null, expression });
    expect(describeRoutes(config)).toMatchObject([{ live: true }]);
    expect(validateAST(buildAST(config)).errors).toEqual([]);
  });

  it.each<[string, RouteExpression]>([
    ['time on its own', variable('time')],
    ['dividing by a moving value', binary('/', literal(1), variable('swing'))],
    ['rounding a moving value', call('round', variable('swing'))],
  ])('%s is left out with a reason, never frozen', (_name, expression) => {
    const config = design({ emitterFlare: 40 }, { source: null, expression });
    expect(codeOf(config)).toBe(codeOf(design({ emitterFlare: 40 })));
    const [report] = describeRoutes(config);
    expect(report!.live).toBe(false);
    expect(report!.note).toMatch(/\.$/);
  });
});

describe('what can’t be routed', () => {
  it.each(['clashColor.r', 'spatialWaveFrequency', 'ignitionMs', 'lockupRadius', 'scrollSpeed', 'ledCount'])('%s is refused with a reason', (target) => {
    expect(whyNotLive(target)).toMatch(/\.$/);
    expect(codeOf(design({}, { target }))).toBe(codeOf(design()));
    expect(generateStyleCode(design({}, { target }))).toContain('left out: swing -> ');
  });

  it('refuses preon and unknown sources', () => {
    expect(whySourceNotLive('preon')).toMatch(/\.$/);
    expect(whySourceNotLive('moon')).toMatch(/\.$/);
    expect(codeOf(design({}, { source: 'preon' }))).toBe(codeOf(design()));
  });

  it('says when multiplying leaves a slider at 0', () => {
    expect(describeRoutes(design({}, { combinator: 'multiply' }))[0]).toMatchObject({ live: false, note: expect.stringContaining('Add') });
  });

  it('says what a slider needs before it shows', () => {
    expect(whatRouteNeeds(design(), 'noiseSpeed')).toContain('Noise Intensity');
    expect(whatRouteNeeds(design({ noiseIntensity: 20 }), 'noiseSpeed')).toBeNull();
    expect(whatRouteNeeds(design({}, { target: 'noiseIntensity' }), 'noiseSpeed')).toBeNull();
  });
});

describe('the rest of the code', () => {
  it('is unchanged without a running route', () => {
    const plain = generateStyleCode(design());
    expect(generateStyleCode({ ...design(), modulation: { version: 1, bindings: [] } } as BladeConfig)).toBe(plain);
    expect(codeOf(design({}, { bypassed: true }))).toBe(plain);
  });

  it('lists each route once in the comment', () => {
    const code = generateStyleCode(design({}, {}, { target: 'ignitionMs' }, { source: 'sound', target: 'shimmer' }));
    const lines = code.split('\n').filter((line) => /^\/\/ {3}(live|left out): /.test(line));
    expect(lines).toHaveLength(3);
    expect(lines.map((line) => line.includes('live: '))).toEqual([true, false, true]);
  });
});

describe('routes next to layers and reactions', () => {
  const red = { r: 255, g: 20, b: 0 };
  const own: Partial<BladeConfig> = {
    layers: [{ id: 'l', kind: 'style', style: 'pulse', color: red, strength: 100, from: 0, to: 100, softness: 0 }],
    reactions: [{ id: 'r', when: 'clash', do: 'style', style: 'pulse', color: red, place: 'all', at: 50, size: 30, strength: 100, holdMs: 100, fadeMs: 300 }],
  };
  const partsOf = (config: BladeConfig) => buildAST(config).args[0]!.args.map((n) => emitCode(n, { minified: true }));

  it('a base color route leaves their colors alone', () => {
    const [baseBefore, ...before] = partsOf(design(own));
    const [baseAfter, ...after] = partsOf(design(own, { source: 'swing', target: 'baseColor.r' }));
    expect(baseAfter).not.toBe(baseBefore);
    expect(after).toEqual(before);
  });

  it('both reach the code, and it is valid', () => {
    const config = design(own, { source: 'swing', target: 'emitterFlare' });
    const added = partsOf(config).filter((p) => !partsOf(design(own)).includes(p));
    expect(added.join()).toContain('SwingSpeed');
    expect(validateAST(buildAST(config)).errors).toEqual([]);
  });
});
