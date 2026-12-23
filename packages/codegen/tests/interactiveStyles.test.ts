// ─── The export reacts like the engine preview ───
//
// Plays the same motion, sound and clashes to an engine style and to its
// generated code, then compares the two blades.

import { describe, it, expect } from 'vitest';
import { createStyle } from '../../engine/src/styles/index.js';
import type { StyleContext } from '../../engine/src/types.js';
import { EffectManager, PROFFIE_MAX, evaluateTemplateString } from '@kyberstation/template-eval';
import { buildAST, emitCode } from '../src/index.js';
import type { BladeConfig, RGB } from '../src/index.js';

const LEDS = 144;
const FRAME_MS = 10;
const BLUE: RGB = { r: 0, g: 100, b: 255 };

interface Input {
  /** 0-1 */
  swing?: number;
  /** -1 (down) to 1 (up) */
  angle?: number;
  /** -1 to 1 */
  twist?: number;
  /** 0-1 */
  sound?: number;
  clash?: boolean;
}

/** Every LED of both blades, averaged over the last `average` ms of `script`. */
function play(style: string, ms: number, script: (t: number) => Input, average = 200, extra: Partial<BladeConfig> = {}) {
  const config = {
    baseColor: BLUE,
    clashColor: { r: 255, g: 255, b: 255 },
    lockupColor: { r: 255, g: 200, b: 50 },
    blastColor: { r: 255, g: 255, b: 200 },
    style,
    ignition: 'standard',
    retraction: 'standard',
    ignitionMs: 300,
    retractionMs: 500,
    shimmer: 0,
    ledCount: LEDS,
    ...extra,
  } as BladeConfig;
  const base = buildAST(config).args[0]!.args[0]!;
  const exported = evaluateTemplateString(emitCode(base, { minified: true }));
  const engine = createStyle(style);
  const effects = new EffectManager();
  effects.triggerEffectAt('EFFECT_IGNITION', 0);

  const blank = () => Array.from({ length: LEDS }, () => ({ r: 0, g: 0, b: 0 }));
  const [preview, saber] = [blank(), blank()];
  /** Brightness of the middle LED, frame by frame. */
  const history: Array<{ preview: number; saber: number }> = [];
  let clashCount = 0;
  let frames = 0;
  for (let t = 0; t <= ms; t += FRAME_MS) {
    const { swing = 0, angle = 0, twist = 0, sound = 0, clash = false } = script(t);
    if (clash) {
      clashCount++;
      effects.triggerEffectAt('EFFECT_CLASH', t);
    }
    exported.run(
      {
        isOn: true,
        numLeds: LEDS,
        timeMs: t,
        deltaMsF: FRAME_MS,
        swingSpeed: swing * PROFFIE_MAX,
        bladeAngle: ((angle + 1) / 2) * PROFFIE_MAX,
        twistAngle: ((twist + 1) / 2) * PROFFIE_MAX,
        soundLevel: sound * PROFFIE_MAX,
        batteryLevel: PROFFIE_MAX,
        variation: 0,
      },
      effects,
    );
    const context = {
      time: t, swingSpeed: swing, bladeAngle: angle, twistAngle: twist, soundLevel: sound, batteryLevel: 1, clashCount, config,
    } as unknown as StyleContext;
    const keep = t > ms - average;
    if (keep) frames++;
    for (let led = 0; led < LEDS; led++) {
      const p = engine.getColor(led / (LEDS - 1), t, context);
      const s = exported.getColor(led);
      if (led === LEDS / 2) history.push({ preview: total(p), saber: total(s) });
      if (!keep) continue;
      for (const [sum, c] of [[preview[led]!, p], [saber[led]!, s]] as const) {
        sum.r += c.r;
        sum.g += c.g;
        sum.b += c.b;
      }
    }
  }
  const finish = (blade: RGB[]) => blade.map((c) => ({ r: c.r / frames, g: c.g / frames, b: c.b / frames }));
  return { preview: finish(preview), saber: finish(saber), history };
}

const total = (c: RGB) => c.r + c.g + c.b;
const brightest = (blade: RGB[]) => blade.reduce((best, c, i) => (total(c) > total(blade[best]!) ? i : best), 0) / (LEDS - 1);
const meanOf = (blade: RGB[], from = 0, to = 1): RGB => {
  const part = blade.slice(Math.round(from * LEDS), Math.round(to * LEDS));
  const sum = part.reduce((a, c) => ({ r: a.r + c.r, g: a.g + c.g, b: a.b + c.b }), { r: 0, g: 0, b: 0 });
  return { r: sum.r / part.length, g: sum.g / part.length, b: sum.b / part.length };
};
/** Mean difference per channel, 0-255. */
const difference = (a: RGB[], b: RGB[]) =>
  a.reduce((sum, c, i) => sum + Math.abs(c.r - b[i]!.r) + Math.abs(c.g - b[i]!.g) + Math.abs(c.b - b[i]!.b), 0) / (3 * a.length);

describe('rollingStar', () => {
  it.each([[-0.6, 0.94], [0.6, 0.06]])('tilt %f: the star settles at %f', (angle, end) => {
    const { preview, saber } = play('rollingStar', 3000, () => ({ angle }));
    expect(brightest(preview)).toBeCloseTo(end, 1);
    expect(brightest(saber)).toBeCloseTo(end, 1);
    expect(difference(preview, saber)).toBeLessThan(8);
  });

  it('rolls faster the steeper the blade', () => {
    const at = (angle: number) => {
      const { preview, saber } = play('rollingStar', 2400, (t) => ({ angle: t < 2000 ? 1 : angle }), 20);
      expect(brightest(saber)).toBeCloseTo(brightest(preview), 1);
      return brightest(saber);
    };
    expect(at(-0.9)).toBeGreaterThan(at(-0.3) + 0.2);
  });
});

describe('fury', () => {
  it('heats from the hilt while swinging and cools at rest', () => {
    const hot = play('fury', 1800, (t) => ({ swing: t > 300 ? 0.5 : 0 }));
    for (const blade of [hot.preview, hot.saber]) {
      expect(meanOf(blade, 0, 0.1).r).toBeGreaterThan(200);
      expect(meanOf(blade, 0.9, 1)).toEqual(BLUE);
    }
    expect(difference(hot.preview, hot.saber)).toBeLessThan(15);
    const rested = play('fury', 12000, (t) => ({ swing: t > 300 && t < 1800 ? 0.5 : 0 }));
    expect(difference(rested.saber, rested.saber.map(() => BLUE))).toBeLessThan(1);
  });
});

describe('kyberDial', () => {
  it.each([0, 0.33, -0.5, 0.9])('twist %f picks the same color in both', (twist) => {
    const { preview, saber } = play('kyberDial', 4000, () => ({ twist }));
    expect(difference(preview, saber)).toBeLessThan(6);
  });

  it('new color reaches the hilt before the tip', () => {
    const { saber } = play('kyberDial', 2200, (t) => ({ twist: t > 2000 ? 0.6 : 0 }), 20);
    expect(meanOf(saber, 0, 0.05).b).toBeLessThan(meanOf(saber, 0.95, 1).b - 40);
  });
});

describe('soundMeter', () => {
  it('fills further when the saber is louder', () => {
    const lit = (sound: number) => {
      const { preview, saber } = play('soundMeter', 3000, () => ({ sound }), 1000);
      return [preview, saber].map((blade) => blade.filter((c) => c.b > 120).length / LEDS);
    };
    const [quiet, loud] = [lit(0.1), lit(0.7)];
    expect(loud[0]).toBeGreaterThan(quiet[0]! + 0.2);
    expect(loud[1]).toBeGreaterThan(quiet[1]! + 0.2);
  });
});

describe('storm', () => {
  it('is dark at rest and strikes on a hard swing', () => {
    const calm = play('storm', 2000, () => ({}), 1500);
    const strike = play('storm', 2100, (t) => ({ swing: t > 2000 ? 0.8 : 0 }), 80);
    for (const side of ['preview', 'saber'] as const) {
      expect(total(meanOf(calm[side]))).toBeLessThan(110);
      expect(total(meanOf(strike[side]))).toBeGreaterThan(2 * total(meanOf(calm[side])));
    }
  });
});

describe('resonance', () => {
  it.each([1, 2, 5, 6])('%i clashes: the same hue in both', (clashes) => {
    const { preview, saber } = play('resonance', 1000 * clashes + 3000, (t) => ({
      clash: t > 0 && t % 1000 === 0 && t <= clashes * 1000,
    }));
    expect(difference(preview, saber)).toBeLessThan(6);
  });

  it('is back at the first color after six', () => {
    const { saber } = play('resonance', 9000, (t) => ({ clash: t > 0 && t % 1000 === 0 && t <= 6000 }));
    expect(meanOf(saber, 0.6, 1).b).toBeGreaterThan(250);
    expect(meanOf(saber, 0.6, 1).r).toBeLessThan(5);
  });
});

describe('heartbeat', () => {
  it('beats at the same rate in both, faster with motion', () => {
    const beats = (swing: number) => {
      const { history } = play('heartbeat', 14000, () => ({ swing }));
      return (['preview', 'saber'] as const).map((side) => {
        // Two bumps pass the middle of the blade per beat.
        const lit = history.slice(400).map((frame) => frame[side] > 230);
        return lit.filter((on, i) => on && lit[i - 1] === false).length / 2;
      });
    };
    const [calm, busy] = [beats(0), beats(0.6)];
    // Ten seconds at 55 and at 170 beats a minute.
    for (const count of calm) expect(Math.abs(count - 9.2)).toBeLessThanOrEqual(1);
    for (const count of busy) expect(Math.abs(count - 28.3)).toBeLessThanOrEqual(1);
  });
});

describe('styles repaired to match their preview', () => {
  it.each(['gravity', 'darksaber', 'candle', 'neutron', 'cascade', 'tidal', 'mirage', 'dataStream', 'nebula', 'moire', 'vortex', 'automata'])(
    '%s: about the same light and color over time',
    (style) => {
      const { preview, saber } = play(style, 10000, () => ({}), 9000);
      const [p, s] = [meanOf(preview), meanOf(saber)];
      expect(Math.max(Math.abs(p.r - s.r), Math.abs(p.g - s.g), Math.abs(p.b - s.b))).toBeLessThan(55);
    },
    // Ten simulated seconds per style: over 5 s of real time on a busy machine.
    30_000,
  );

  it('painted puts every region where it was painted', () => {
    const { preview, saber } = play('painted', 1000, () => ({}), 200, {
      colorPositions: [
        { position: 0.8, color: { r: 0, g: 255, b: 0 }, width: 0.3 },
        { position: 0.1, color: { r: 255, g: 0, b: 0 }, width: 0.2 },
        { position: 0.4, color: { r: 0, g: 0, b: 255 }, width: 0.2 },
      ],
    } as Partial<BladeConfig>);
    expect(difference(preview, saber)).toBeLessThan(10);
  });
});
