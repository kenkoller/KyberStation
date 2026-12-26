// Words and pictures in the air: which dot each LED shows, by the angle of the
// blade. `scripts/air-check/run.sh` compares this with the code on the saber.

import { describe, expect, it } from 'vitest';
import { EffectManager, evaluateTemplateString, PROFFIE_MAX } from '../src/index';
import type { BladeState } from '../src/index';

/** The lit LEDs of a ten LED blade, as # and dots from hilt to tip. */
function seen(code: string, swingAngle?: number, over: Partial<BladeState> = {}): string {
  const style = evaluateTemplateString(code);
  style.run({
    isOn: true, numLeds: 10, timeMs: 0, deltaMsF: 10, swingSpeed: 0, bladeAngle: 16384, twistAngle: 16384,
    soundLevel: 16384, batteryLevel: PROFFIE_MAX, variation: 0, swingAngle, ...over,
  }, new EffectManager());
  return Array.from({ length: 10 }, (_, led) => {
    const { r, g, b } = style.getColor(led);
    return r + g + b > 0 ? '#' : '.';
  }).join('');
}

// Two columns of five dots. The first has only its lowest dot, the second all.
const PICTURE = `AirPicture<2,5,0,${0b11111_00001}>`;
const word = (rest = '100,0,100') => `Layers<Black,AlphaL<White,InTheAirF<${PICTURE},${rest}>>>`;

describe('words in the air', () => {
  it('picks the column by the angle, and is dark outside the word', () => {
    expect(seen(word(), -25)).toBe('##........');
    expect(seen(word(), 25)).toBe('##########');
    expect(seen(word(), -51)).toBe('..........');
    expect(seen(word(), 51)).toBe('..........');
  });

  it('is dark while the blade is held still, or off', () => {
    expect(seen(word())).toBe('..........');
    expect(seen(word(), 25, { isOn: false })).toBe('..........');
  });

  it('keeps the letters upright when the tip passes below the hand', () => {
    // Straight down and a bit to the side of the first column: its lowest dot is now at the tip.
    expect(seen(word(), 180 + 25)).toBe('........##');
    expect(seen(word(), 180 - 25)).toBe('##########');
  });

  it('stays in its part of the blade, and Mirror turns it around', () => {
    expect(seen(word('100,50,100'), 25)).toBe('.....#####');
    expect(seen(word('100,0,100,1'), 25)).toBe('##........');
  });

  it('waits for a blast, paints one whole swing and is dark again', () => {
    const style = evaluateTemplateString(word('100,0,100,0,1'));
    const effects = new EffectManager();
    let timeMs = 0;
    const at = (swingAngle?: number, isOn = true) => {
      timeMs += 10;
      style.run({
        isOn, numLeds: 10, timeMs, deltaMsF: 10, swingSpeed: 0, bladeAngle: 16384, twistAngle: 16384,
        soundLevel: 16384, batteryLevel: PROFFIE_MAX, variation: 0, swingAngle,
      }, effects);
      return Array.from({ length: 10 }, (_, led) => style.getColor(led)).some(({ r }) => r > 0);
    };
    const swing = (...angles: number[]) => angles.map((a) => at(a));
    const dark = [false, false, false, false];
    expect(swing(-60, -25, 25, 60)).toEqual(dark);
    effects.triggerEffectAt('EFFECT_BLAST', timeMs, 0.5);
    // The way out to where the word begins is only half of it.
    expect(at()).toBe(false);
    expect(swing(25, -25, -60)).toEqual([true, true, false]);
    expect(swing(-60, -25, 25, 60)).toEqual([false, true, true, false]);
    expect(swing(60, 25, -25, -60)).toEqual(dark);
    // Stopped short of the end, but far enough.
    effects.triggerEffectAt('EFFECT_BLAST', timeMs, 0.5);
    expect(swing(-60, -25, 25, 45)).toEqual([false, true, true, true]);
    expect(at()).toBe(false);
    expect(swing(25, -25)).toEqual([false, false]);
    // Turning the saber off forgets it.
    effects.triggerEffectAt('EFFECT_BLAST', timeMs, 0.5);
    expect(at(-60)).toBe(false);
    at(undefined, false);
    expect(swing(-25, 25)).toEqual([false, false]);
  });

  it('shows the colors of a picture, over the style below it', () => {
    // One column of two dots: color 1 (red) at the hilt, nothing at the tip.
    const code = `Layers<Blue,InTheAirL<AirPicture<1,2,1,${0xff0000},1>,100,0,100>>`;
    const style = evaluateTemplateString(code);
    style.run({
      isOn: true, numLeds: 10, timeMs: 0, deltaMsF: 10, swingSpeed: 0, bladeAngle: 16384, twistAngle: 16384,
      soundLevel: 16384, batteryLevel: PROFFIE_MAX, variation: 0, swingAngle: 0,
    }, new EffectManager());
    expect(style.getColor(0)).toMatchObject({ r: 255, g: 0, b: 0 });
    expect(style.getColor(9)).toMatchObject({ r: 0, g: 0, b: 255 });
  });

  it('refuses a picture with too few numbers', () => {
    expect(() => evaluateTemplateString('InTheAirL<AirPicture<40,40,0,1>>')).toThrow(/fewer numbers/);
  });
});
