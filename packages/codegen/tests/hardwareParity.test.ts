// ─── What the generated code shows, frame by frame ───
//
// Runs codegen's output through the template-eval interpreter (Hardware
// Preview) and compares it with the engine's own animation, or with what
// ProffieOS does. These all compiled or parsed fine while looking wrong.

import { describe, it, expect } from 'vitest';
import { createIgnition } from '../../engine/src/ignition/index.js';
import {
  alphaOf,
  CLEAR,
  EffectManager,
  PROFFIE_MAX,
  evaluateTemplateString,
} from '@kyberstation/template-eval';
import type { BladeState, StyleTemplate, Transition } from '@kyberstation/template-eval';
import { buildAST, emitCode, generateStyleCode, ignitionFromID, retractionFromID, TRANSITION_MAPPINGS } from '../src/index.js';
import type { BladeConfig, StyleNode } from '../src/index.js';

const LEDS = 144;
const FRAME_MS = 10;

function makeConfig(overrides: Partial<BladeConfig> = {}): BladeConfig {
  return {
    baseColor: { r: 0, g: 100, b: 255 },
    clashColor: { r: 255, g: 255, b: 255 },
    lockupColor: { r: 255, g: 200, b: 50 },
    blastColor: { r: 255, g: 255, b: 200 },
    style: 'stable',
    ignition: 'standard',
    retraction: 'standard',
    ignitionMs: 300,
    retractionMs: 500,
    shimmer: 0,
    ledCount: LEDS,
    ...overrides,
  } as BladeConfig;
}

function state(timeMs: number, overrides: Partial<BladeState> = {}): BladeState {
  return {
    isOn: true,
    numLeds: LEDS,
    timeMs,
    deltaMsF: FRAME_MS,
    swingSpeed: 0,
    bladeAngle: 16384,
    twistAngle: 16384,
    soundLevel: 0,
    batteryLevel: PROFFIE_MAX,
    variation: 0,
    ...overrides,
  };
}

const minified = (node: StyleNode) => emitCode(node, { minified: true });
const leds = Array.from({ length: LEDS }, (_, i) => i);
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Brightness (0-1) of every LED of a white blade per frame, with `code` in
 * InOutTrL: a layer that goes from opaque black (off) to clear (on), or back.
 */
function runTransition(code: string, ms: number, from: 'off' | 'on'): number[][] {
  const tr = evaluateTemplateString(code) as Transition;
  tr.begin();
  const effects = new EffectManager();
  const off = { r: 0, g: 0, b: 0 };
  const [a, b] = from === 'off' ? [off, CLEAR] : [CLEAR, off];
  const frames: number[][] = [];
  for (let t = 0; t <= ms + 5 * FRAME_MS; t += FRAME_MS) {
    tr.run(state(t), effects);
    frames.push(
      leds.map((led) => {
        const layer = tr.blend(a, b, led);
        return layer.b / 255 + 1 - alphaOf(layer);
      }),
    );
  }
  return frames;
}

describe('ignitions never blank and re-ignite', () => {
  const MS = 600;
  // Flash-fill goes dark after its flash and hyperspace starts dark, both on
  // purpose; they get their own tests.
  it.each(['standard', 'stutter', 'glitch', 'crackle', 'swing', 'pulse-wave', 'center', 'spark'])(
    '%s only ever gains light',
    (id) => {
      // Crackle and glitch are random, and a single play now and then dips past
      // the limit by chance. A real blackout shows in every play.
      const code = minified(ignitionFromID(id, MS));
      const plays = Array.from({ length: 8 }, () => runTransition(code, MS, 'off').map(mean));
      const lit = plays[0]!.map((_, frame) => mean(plays.map((play) => play[frame]!)));
      expect(lit[0]).toBeLessThan(0.05);
      expect(lit[lit.length - 1]).toBeCloseTo(1, 2);
      let peak = 0;
      for (const value of lit) {
        // Random dropouts and the crackle's last fade wobble a little.
        expect(value).toBeGreaterThan(peak - 0.12);
        peak = Math.max(peak, value);
      }
    },
  );

  // Hyperspace gets more room: its engine flash goes past full brightness.
  it.each([
    ['stutter', 0.15],
    ['glitch', 0.05],
    ['crackle', 0.15],
    ['swing', 0.05],
    ['pulse-wave', 0.1],
    ['hyperspace', 0.2],
    ['flash-fill', 0.1],
  ])(
    '%s tracks the engine animation',
    (id, tolerance) => {
      const engine = createIgnition(id);
      const frames = runTransition(minified(ignitionFromID(id, MS)), MS, 'off');
      const gaps = frames.slice(0, MS / FRAME_MS + 1).map((frame, i) => {
        const progress = (i * FRAME_MS) / MS;
        return Math.abs(mean(frame) - mean(leds.map((led) => engine.getMask(led / (LEDS - 1), progress))));
      });
      expect(mean(gaps)).toBeLessThan(tolerance);
    },
  );

  it('flash-fill flashes the whole blade, then fills from the hilt', () => {
    const frames = runTransition(minified(ignitionFromID('flash-fill', MS)), MS, 'off');
    expect(mean(frames[2]!)).toBeCloseTo(1, 1);
    const later = frames[MS / FRAME_MS / 2]!;
    expect(later[5]).toBe(1);
    expect(later[LEDS - 5]).toBe(0);
  });

  it('every TrConcat has a color between its transitions', () => {
    const isTransition = (n: StyleNode) => n.name.startsWith('Tr');
    // These end on the color they began with, so what follows starts from there.
    const returns = (n: StyleNode): boolean =>
      /^Tr(Wave|Spark|Delay)X?$/.test(n.name) || (n.name === 'TrJoin' && n.args.every(returns));
    for (const { buildAST: build } of TRANSITION_MAPPINGS) {
      const node = build(MS);
      if (node.name !== 'TrConcat') continue;
      node.args.forEach((arg, i) => {
        const next = node.args[i + 1];
        // A fade that is already over can cut to the end color.
        if (isTransition(arg) && next && next.name !== 'TrInstant' && !returns(arg)) {
          expect(isTransition(next), minified(node)).toBe(false);
        }
      });
    }
  });
});

describe('retractions never re-light', () => {
  const MS = 600;
  it.each(['standard', 'drain', 'flickerOut', 'spaghettify', 'fadeout', 'center'])('%s', (id) => {
    const lit = runTransition(minified(retractionFromID(id, MS)), MS, 'on').map(mean);
    expect(lit[lit.length - 1]).toBeCloseTo(0, 2);
    // Flicker Out dims at random, so it wobbles more on its way down.
    const wobble = id === 'flickerOut' ? 0.25 : 0.12;
    let low = 1;
    for (const value of lit) {
      expect(value).toBeLessThan(low + wobble);
      low = Math.min(low, value);
    }
  });

  it('drain goes dark at the hilt first', () => {
    const half = runTransition(minified(retractionFromID('drain', MS)), MS, 'on')[MS / FRAME_MS / 2]!;
    expect(half[5]).toBe(0);
    expect(half[LEDS - 5]).toBe(1);
  });
});

// ─── Oscillation rates ───

/** Cycles per second of the first `Sin<>` in the style. */
function sinHz(config: BladeConfig): number {
  const code = generateStyleCode(config, { minified: true, comments: false });
  const sin = evaluateTemplateString(/Sin<Int<\d+>>/.exec(code)![0]);
  const effects = new EffectManager();
  let crossings = 0;
  let above = false;
  const seconds = 30;
  for (let t = 0; t < seconds * 1000; t += FRAME_MS) {
    sin.run(state(t), effects);
    const now = sin.getInteger(0) > PROFFIE_MAX / 2;
    if (now && !above) crossings++;
    above = now;
  }
  return crossings / seconds;
}

describe('Sin<> runs at the rate the engine style shows', () => {
  it.each([
    ['sithFlicker', 5],
    ['tempoLock', 2],
    ['shatter', 0.9],
    ['crystalShatter', 1],
    ['rotoscope', 1 / Math.PI],
  ])('%s: %f Hz', (style, hz) => {
    expect(Math.abs(sinHz(makeConfig({ style })) - hz)).toBeLessThan(0.06);
  });
});

// ─── Effects ───

function runStyle(
  config: BladeConfig,
  script: (t: number, effects: EffectManager) => Partial<BladeState> | void,
  untilMs: number,
): StyleTemplate {
  const style = evaluateTemplateString(generateStyleCode(config, { minified: true, comments: false }));
  const effects = new EffectManager();
  for (let t = 0; t <= untilMs; t += FRAME_MS) {
    const overrides = script(t, effects) ?? {};
    style.run(state(t, overrides), effects);
  }
  return style;
}

describe('preon', () => {
  const config = makeConfig({ preonEnabled: true, preonColor: { r: 0, g: 255, b: 0 }, preonMs: 400 });

  it('sits above InOutTrL, which paints an off blade black', () => {
    const names = buildAST(config).args[0]!.args.map((n) => n.name);
    expect(names.indexOf('TransitionEffectL')).toBeGreaterThan(names.indexOf('InOutTrL'));
  });

  it('flashes its color and fades out', () => {
    const layer = buildAST(config).args[0]!.args.at(-1)!;
    const preon = evaluateTemplateString(minified(layer));
    const effects = new EffectManager();
    preon.run(state(0, { isOn: false }), effects);
    expect(preon.getColor(70)).toEqual(CLEAR);
    effects.triggerEffectAt('EFFECT_PREON', 100);
    const at = (t: number) => {
      preon.run(state(t, { isOn: false }), effects);
      return preon.getColor(70).g;
    };
    at(100);
    expect(at(110)).toBeGreaterThan(200);
    expect(at(300)).toBeGreaterThan(80);
    expect(at(700)).toBe(0);
  });
});

describe('melt', () => {
  it('melts the tip and leaves the rest of the blade lit', () => {
    const style = runStyle(
      makeConfig(),
      (t, effects) => {
        if (t === 500) effects.lockupType = 'LOCKUP_MELT';
      },
      1000,
    );
    const hilt = style.getColor(10);
    const tip = style.getColor(LEDS - 3);
    expect(hilt.b).toBeGreaterThan(100);
    expect(tip.r).toBeGreaterThan(200);
  });
});

describe('gravity pools at the end that points down', () => {
  const brightness = (angle: number) => {
    const style = runStyle(makeConfig({ style: 'gravity' }), () => ({ bladeAngle: angle }), 500);
    const sum = (led: number) => {
      const c = style.getColor(led);
      return c.r + c.g + c.b;
    };
    return { hilt: sum(8), tip: sum(LEDS - 9) };
  };

  it('blade down (0): tip; blade up (32768): hilt', () => {
    const down = brightness(0);
    expect(down.tip).toBeGreaterThan(down.hilt);
    const up = brightness(PROFFIE_MAX);
    expect(up.hilt).toBeGreaterThan(up.tip);
  });
});

describe('dual-mode ignition', () => {
  it('selects "up" above the threshold angle and "down" below it', () => {
    const inOut = buildAST(
      makeConfig({
        dualModeIgnition: true,
        ignitionUp: 'spark',
        ignitionDown: 'stutter',
        ignitionAngleThreshold: 0,
      }),
    ).args[0]!.args.find((n) => n.name === 'InOutTrL')!;
    const selector = evaluateTemplateString(minified(inOut.args[0]!.args[0]!));
    const pick = (bladeAngle: number) => {
      selector.run(state(0, { bladeAngle }), new EffectManager());
      return selector.getInteger(0);
    };
    for (const angle of [0, 1, 5000, 16000]) expect(pick(angle)).toBe(0);
    for (const angle of [17000, 25001, 32768]) expect(pick(angle)).toBe(1);
  });
});

// ─── Base-style parameters ───

describe('shimmer', () => {
  const layers = (overrides: Partial<BladeConfig>) => buildAST(makeConfig(overrides)).args[0]!.args;
  const hasShimmer = (overrides: Partial<BladeConfig>) =>
    layers(overrides).some((n) => minified(n).includes('BrownNoiseF'));

  it('adds a layer only when it shows', () => {
    expect(hasShimmer({ shimmer: 0 })).toBe(false);
    for (const style of ['stable', 'unstable', 'gradient', 'painted', 'prism', 'rotoscope']) {
      expect(hasShimmer({ style, shimmer: 0.3 }), style).toBe(true);
    }
    for (const style of ['fire', 'pulse', 'photon', 'aurora', 'gravity']) {
      expect(hasShimmer({ style, shimmer: 0.3 }), style).toBe(false);
    }
  });

  it('dims LEDs by at most the configured amount', () => {
    const levels: number[] = [];
    const layer = evaluateTemplateString(
      `Layers<Rgb<200,200,200>,${minified(layers({ shimmer: 0.3 })[1]!)}>`,
    );
    for (let t = 0; t < 2000; t += FRAME_MS) {
      layer.run(state(t), new EffectManager());
      levels.push(...leds.map((led) => layer.getColor(led).r / 200));
    }
    expect(Math.min(...levels)).toBeGreaterThanOrEqual(0.69);
    expect(Math.min(...levels)).toBeLessThan(0.75);
    expect(Math.max(...levels)).toBeGreaterThan(0.95);
  });
});

describe('gradient stops', () => {
  const stops = (...list: Array<[number, number]>) =>
    list.map(([position, r]) => ({ position, color: { r, g: 0, b: 0 } }));
  const reds = (overrides: Partial<BladeConfig>) =>
    buildAST(makeConfig({ style: 'gradient', ...overrides })).args[0]!.args[0]!.args.map((c) =>
      Number(c.args[0]!.name),
    );

  it('emits even stops as they are', () => {
    expect(reds({ gradientStops: stops([0, 10], [0.5, 200], [1, 90]) })).toEqual([10, 200, 90]);
  });

  it('samples uneven stops so that each color lands where it was put', () => {
    expect(reds({ gradientStops: stops([0, 0], [0.25, 100], [1, 100]) })).toEqual([0, 100, 100, 100, 100]);
  });

  it('honors step interpolation', () => {
    const out = reds({ gradientStops: stops([0, 0], [1, 200]), gradientInterpolation: 'step' });
    expect(new Set(out)).toEqual(new Set([0, 200]));
  });

  it('falls back to baseColor → gradientEnd', () => {
    expect(reds({ gradientEnd: { r: 9, g: 0, b: 0 } })).toEqual([0, 9]);
  });
});
