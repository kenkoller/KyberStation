// Blades written directly in ProffieOS code. The code is the design, so it has
// to pass the same checker as Live code and run in the preview as it is.

import { describe, expect, it } from 'vitest';
import { ALL_PRESETS, CODED_PRESETS, PRESET_CODE } from '../src/index.js';
import { buildAST, checkCode, generateStyleCode } from '../../codegen/src/index.js';
import { EffectManager, evaluateTemplateString, isRegistered } from '../../template-eval/src/index.js';
import type { BladeConfig } from '../../codegen/src/types.js';

const codeOf = (preset: { config: unknown }) => (preset.config as BladeConfig).importedRawCode!;
const styleOf = (code: string) => evaluateTemplateString(code.trim().replace(/^StylePtr</, '').replace(/>\(\)$/, ''));

describe('blades written in code', () => {
  it('are in the gallery, with ids and names nobody else has', () => {
    expect(CODED_PRESETS).toHaveLength(24);
    for (const preset of CODED_PRESETS) {
      expect(preset.id).toMatch(/^coded-[a-z]+(-[a-z]+)*$/);
      expect(ALL_PRESETS.filter((p) => p.id === preset.id), preset.id).toEqual([preset]);
      expect(ALL_PRESETS.filter((p) => p.name.toLowerCase() === preset.name.toLowerCase()), preset.name).toEqual([preset]);
      expect(preset.config).toMatchObject({ name: preset.name, importedSource: PRESET_CODE });
    }
    expect(new Set(CODED_PRESETS.map(codeOf)).size).toBe(CODED_PRESETS.length);
  });

  it('say what they do in short plain sentences', () => {
    for (const { id, description } of CODED_PRESETS) {
      expect(description, id).not.toMatch(/[—–;!]/);
      for (const sentence of description!.split(/(?<=\.) /)) expect(sentence.split(' ').length, `${id}: ${sentence}`).toBeLessThanOrEqual(26);
    }
  });

  describe.each(CODED_PRESETS.map((p) => [p.id, p] as const))('%s', (_, preset) => {
    const code = codeOf(preset);

    it('has nothing the checker complains about, and nothing the preview leaves out', () => {
      expect(checkCode(code).problems).toEqual([]);
      const names = new Set(code.match(/\b[A-Z]\w*(?=<)/g));
      expect([...names].filter((name) => name !== 'StylePtr' && !isRegistered(name))).toEqual([]);
      expect(code).not.toContain('EffectPosition<');
    });

    it('is exported as it is', () => {
      const [header, ...rest] = generateStyleCode(preset.config as BladeConfig, { comments: false }).split('\n');
      expect(header).toBe(`// ${preset.name}, a KyberStation preset written directly in ProffieOS code.`);
      expect(rest.join('\n')).toBe(code);
    });

    it('still makes a valid blade from its colors and timing, turned back into controls', () => {
      const { importedRawCode, importedSource, ...plain } = preset.config as BladeConfig & { importedSource?: string };
      expect(generateStyleCode(plain as BladeConfig)).toMatch(/^StylePtr<[\s\S]+>\(\)/);
      expect(buildAST(plain as BladeConfig)).toBeTruthy();
    });
  });

  // ─── What the descriptions promise ───

  const LEDS = 100;
  /** Plays a blade and returns its colors at the end; `hits` are clashes, one every `gap` ms. */
  function play(name: string, { hits = 0, gap = 1500, bladeAngle = 16384 } = {}) {
    const style = styleOf(codeOf(CODED_PRESETS.find((p) => p.name === name)!));
    const effects = new EffectManager();
    let t = 0;
    const runTo = (end: number) => {
      for (; t < end; t += 10) {
        style.run({
          isOn: true, numLeds: LEDS, timeMs: t, deltaMsF: 10, swingSpeed: 0, bladeAngle, twistAngle: 16384,
          soundLevel: 16384, batteryLevel: 32768, variation: 0,
        }, effects);
      }
      return Array.from({ length: LEDS }, (_, led) => style.getColor(led));
    };
    runTo(2000);
    for (let i = 0; i < hits; i++) {
      effects.triggerEffectAt('EFFECT_CLASH', t);
      runTo(t + gap);
    }
    return { now: runTo(t), after: (ms: number) => runTo(t + ms) };
  }

  it('Stacker fills up with seven hits and clears on the eighth', () => {
    const lit = (hits: number) => play('Stacker', { hits }).now.filter((c) => c.r + c.g + c.b > 100).length;
    expect([1, 4, 7].map(lit)).toEqual([13, 51, 88].map((n) => expect.closeTo(n, -0.5)));
    expect(lit(8)).toBeLessThan(5);
  });

  it('Snake grows nine times and starts over with the tenth hit', () => {
    const size = (hits: number) => {
      const { after } = play('Snake', { hits, gap: 300 });
      let longest = 0;
      for (let i = 0; i < 90; i++) longest = Math.max(longest, after(50).filter((c) => c.g > 60).length);
      return longest;
    };
    const sizes = [0, 5, 9, 10].map(size);
    expect(sizes[1]).toBeGreaterThan(sizes[0]! * 2);
    expect(sizes[2]).toBeGreaterThan(sizes[1]! * 1.3);
    expect(sizes[3]).toBeLessThan(sizes[1]!);
  });

  it('Waterfall runs toward the hilt when raised, toward the tip when lowered, and stands still when level', () => {
    const moved = (bladeAngle: number) => {
      const { now, after } = play('Waterfall', { bladeAngle });
      const next = after(20);
      const off = (by: number) => now.slice(15, 85).reduce((sum, c, i) => sum + Math.abs(c.r - next[i + 15 + by]!.r), 0);
      return Array.from({ length: 25 }, (_, i) => i - 12).reduce((best, by) => (off(by) < off(best) ? by : best), 0);
    };
    expect(moved(30000)).toBeLessThan(0);
    expect(moved(3000)).toBeGreaterThan(0);
    expect(moved(16384)).toBe(0);
  });

  it('Bleeding Crystal is white at first and red after five hits', () => {
    const [before, bled] = [play('Bleeding Crystal').now[50]!, play('Bleeding Crystal', { hits: 5, gap: 2500 }).now[50]!];
    expect(Math.min(before.r, before.g, before.b)).toBeGreaterThan(90);
    expect(bled.r).toBeGreaterThan(90);
    expect(Math.max(bled.g, bled.b)).toBeLessThan(20);
  });
});
