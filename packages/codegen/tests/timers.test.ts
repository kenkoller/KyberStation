// How long things last must not depend on when they started: ProffieOS's
// `HoldPeakF` starts its hold only at a new highest value.
import { describe, expect, it } from 'vitest';
import { EffectManager, PROFFIE_MAX, evaluateTemplateString } from '@kyberstation/template-eval';
import { buildAST, type BladeConfig } from '../src/ASTBuilder.js';
import { emitCode } from '../src/CodeEmitter.js';
import type { Reaction } from '../src/composition.js';

const BASE = {
  baseColor: { r: 0, g: 0, b: 255 }, clashColor: { r: 0, g: 0, b: 255 }, lockupColor: { r: 0, g: 0, b: 255 }, blastColor: { r: 0, g: 0, b: 255 },
  style: 'gradient', gradientEnd: { r: 0, g: 0, b: 255 }, ignition: 'standard', retraction: 'standard', ignitionMs: 1, retractionMs: 1, shimmer: 0, ledCount: 20,
} as BladeConfig;

interface Input { swing?: number; clash?: boolean }

/** Red of the middle LED every 10 ms. */
function red(extra: Partial<BladeConfig>, ms: number, script: (t: number) => Input): number[] {
  const style = evaluateTemplateString(emitCode(buildAST({ ...BASE, ...extra }), { minified: true }));
  const effects = new EffectManager();
  effects.triggerEffectAt('EFFECT_IGNITION', 0);
  return Array.from({ length: ms / 10 + 1 }, (_, i) => {
    const timeMs = i * 10;
    const { swing = 0, clash } = script(timeMs);
    if (clash) effects.triggerEffectAt('EFFECT_CLASH', timeMs);
    style.run({
      isOn: true, numLeds: 20, timeMs, deltaMsF: 10, swingSpeed: swing * PROFFIE_MAX, bladeAngle: PROFFIE_MAX / 2,
      twistAngle: PROFFIE_MAX / 2, soundLevel: 0, batteryLevel: PROFFIE_MAX, variation: 0,
    }, effects);
    return style.getColor(10).r;
  });
}
const reaction = (x: Partial<Reaction>): Partial<BladeConfig> => ({
  reactions: [{ id: 'r', when: 'swing', do: 'color', color: { r: 255, g: 0, b: 0 }, place: 'all', at: 50, size: 50, strength: 100, holdMs: 1000, fadeMs: 500, ...x }],
});
/** The last moment it is at least half red. */
const until = (levels: number[]) => levels.findLastIndex((r) => r > 127) * 10;

describe('timers', () => {
  // Swings of different lengths, all ending at 5 s.
  const starts = [900, 1300, 2150, 3000, 4400, 4950];

  it.each(starts)('a reaction stays for its whole time after a swing that began at %i ms', (start) => {
    const end = until(red(reaction({}), 8000, (t) => ({ swing: t >= start && t < 5000 ? 1 : 0 })));
    expect(Math.abs(end - (5000 + 1000 + 250))).toBeLessThanOrEqual(30);
  });

  it.each(starts)('holding still counts from the end of a swing that began at %i ms', (start) => {
    const levels = red(reaction({ when: 'still', amount: 2, holdMs: 0, fadeMs: 10 }), 9000, (t) => ({ swing: t < 500 || (t >= start && t < 5000) ? 1 : 0 }));
    const on = levels.findIndex((r, i) => i * 10 >= 5000 && r > 127) * 10;
    expect(Math.abs(on - 7000)).toBeLessThanOrEqual(30);
  });

  it('a second hit starts the time again', () => {
    const hits = (...at: number[]) => until(red(reaction({ when: 'clash' }), 6000, (t) => ({ clash: at.includes(t) })));
    expect(hits(1000, 1900) - hits(1000)).toBe(900);
  });

  it('a shake may be slower than four jolts in 0.4 s', () => {
    const flare = {
      emitterFlare: 90, emitterFlareWidth: 100,
      modulation: { version: 1, bindings: [{ id: 'm', source: 'gesture-shake', expression: null, target: 'baseColor.r', combinator: 'replace', amount: 1 }] },
    } as Partial<BladeConfig>;
    const jolts = (every: number, count: number) => (t: number) => ({ swing: t >= 1000 && t < 1000 + every * count && (t - 1000) % every < 30 ? 1 : 0 });
    expect(Math.max(...red(flare, 4000, jolts(250, 5)).slice(100))).toBeGreaterThan(127);
    expect(red(flare, 6000, jolts(700, 5))).toEqual(red(flare, 6000, () => ({})));
  });
});
