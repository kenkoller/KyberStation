// Details that show on the blade, taken from what ProffieOS itself renders.
// `scripts/preview-check` compares whole styles against the real thing.

import { describe, expect, it } from 'vitest';
import { EffectManager, evaluateTemplateString, PROFFIE_MAX } from '../src/index';
import type { BladeState, LockupType } from '../src/index';

const LEDS = 100;
const state = (timeMs: number, over: Partial<BladeState> = {}): BladeState => ({
  isOn: true, numLeds: LEDS, timeMs, deltaMsF: 10, swingSpeed: 0, bladeAngle: 16384, twistAngle: 16384,
  soundLevel: 16384, batteryLevel: PROFFIE_MAX, variation: 0, ...over,
});

function first(code: string, over: Partial<BladeState> = {}, lockup: LockupType = 'LOCKUP_NONE') {
  const style = evaluateTemplateString(code);
  const effects = new EffectManager();
  effects.lockupType = lockup;
  style.run(state(0, over), effects);
  return style;
}

describe('opacity', () => {
  it('keeps a dark layer opaque', () => {
    expect(first('Layers<White,AlphaL<Black,Int<32768>>>').getColor(0)).toEqual({ r: 0, g: 0, b: 0 });
  });

  it('is independent of how bright the layer is', () => {
    const c = first('Layers<Rgb<0,0,200>,AlphaL<Rgb<50,0,0>,Int<16384>>>').getColor(0);
    expect(c).toEqual({ r: 25, g: 0, b: 100 });
  });

  it('dims a half-transparent lockup above a clash layer, as ProffieOS does', () => {
    const lockup = 'LockupTrL<AlphaL<Rgb<200,0,0>,Int<16384>>,TrInstant,TrInstant,SaberBase::LOCKUP_NORMAL>';
    const red = (style: string) => first(style, {}, 'LOCKUP_NORMAL').getColor(0).r;
    expect(red(`Layers<Blue,${lockup}>`)).toBeCloseTo(100);
    expect(red(`Layers<Blue,SimpleClashL<White>,${lockup}>`)).toBeCloseTo(50);
    expect(red(`Layers<Blue,${lockup},SimpleClashL<White>>`)).toBeCloseTo(100);
  });
});

describe('stab', () => {
  const run = (code: string) => {
    const style = evaluateTemplateString(code);
    const effects = new EffectManager();
    style.run(state(0), effects);
    effects.triggerEffectAt('EFFECT_STAB', 10);
    style.run(state(10), effects);
    return [style.getColor(5).b, style.getColor(LEDS - 1).b];
  };

  it('counts as a clash at the tip', () => {
    const [hilt, tip] = run('Layers<Red,SimpleClashL<Blue>>');
    expect(hilt).toBe(0);
    expect(tip).toBeGreaterThan(200);
  });

  it('is left to a layer made for it', () => {
    expect(run('Layers<Red,SimpleClashL<Blue>,TransitionEffectL<TrConcat<TrInstant,Green,TrFade<100>>,EFFECT_STAB>>'))
      .toEqual([0, 0]);
  });
});

describe('lockup', () => {
  it('leaves a type to the LockupTrL that is made for it', () => {
    const code = 'Layers<Red,LockupL<Green,Green,Int<32768>,Int<32768>>,LockupTrL<Blue,TrInstant,TrInstant,SaberBase::LOCKUP_DRAG>>';
    expect(first(code, {}, 'LOCKUP_DRAG').getColor(0)).toEqual({ r: 0, g: 0, b: 255 });
    expect(first(code, {}, 'LOCKUP_MELT').getColor(0)).toEqual({ r: 0, g: 255, b: 0 });
  });
});

describe('functions', () => {
  const value = (code: string, over: Partial<BladeState> = {}, led = 0) => first(code, over).getInteger(led);

  it('reads swing speed in degrees per second', () => {
    expect(value('SwingSpeed<500>', { swingSpeed: 16384 })).toBe(16384);
    expect(value('SwingSpeed<250>', { swingSpeed: 16384 })).toBe(PROFFIE_MAX);
  });

  it('fits the blade angle to its range', () => {
    expect(value('BladeAngle<16384,32768>', { bladeAngle: 24576 })).toBe(16384);
    expect(value('BladeAngle<16384,32768>', { bladeAngle: 10000 })).toBe(0);
  });

  it('gives the whole blade one sound level per frame', () => {
    const style = first('NoisySoundLevel');
    expect(new Set([0, 30, 99].map((led) => style.getInteger(led))).size).toBe(1);
  });

  it('reads binary numbers', () => {
    expect(value('Int<0b1010>')).toBe(10);
  });
});

describe('TrColorCycle', () => {
  it('goes on from where it stopped, and counts a long break as none', () => {
    // Five turns in 1000 ms, with the one frame after its time is up, so every time looks the same.
    const style = evaluateTemplateString('Layers<Black,TransitionEffectL<TrConcat<TrInstant,White,TrColorCycle<990,300,300>>,EFFECT_BLAST>>');
    const effects = new EffectManager();
    const halfway = (start: number) => {
      style.run(state(start - 10), effects);
      effects.triggerEffectAt('EFFECT_BLAST', start);
      let lit: boolean[] = [];
      for (let t = 0; t <= 1020; t += 10) {
        style.run(state(start + t), effects);
        if (t === 500) lit = Array.from({ length: LEDS }, (_, led) => style.getColor(led).r > 127);
      }
      return lit;
    };
    const once = halfway(1000);
    expect(once.filter(Boolean).length).toBeCloseTo(LEDS / 2, -1);
    expect(halfway(20000)).toEqual(once);
    expect(halfway(40000)).toEqual(once);
  });
});

describe('named colors', () => {
  it('are the ones ProffieOS uses, not the web ones', () => {
    expect(first('Orange').getColor(0)).toEqual({ r: 255, g: 97, b: 0 });
    expect(first('DeepSkyBlue').getColor(0)).toEqual({ r: 0, g: 135, b: 255 });
  });
});

describe('StrobeF', () => {
  it('counts in whole milliseconds: 15 times a second is 66 ms dark, not 66.7', () => {
    const style = evaluateTemplateString('Strobe<Black,White,15,10>');
    const effects = new EffectManager();
    const starts: number[] = [];
    for (let t = 0, lit = false; t <= 800; t++) {
      style.run(state(t), effects);
      const now = style.getColor(0).r > 0;
      if (now && !lit) starts.push(t);
      lit = now;
    }
    expect(starts.slice(0, 3)).toEqual([67, 143, 219]);
    expect(starts.at(-1)).toBe(751);
  });
});

describe('effect detectors', () => {
  // The color after the delay counts hits: red for none, green for one.
  const code = 'Layers<Black,TransitionEffectL<TrConcat<TrDelay<400>,Black,TrInstant,'
    + 'ColorSelect<IncrementModuloF<EffectPulseF<EFFECT_CLASH>,Int<2>,Int<1>>,TrInstant,Red,Green>,TrDelay<9000>>,EFFECT_CLASH>>';

  it('finds the hit that started a transition, even when they first run in the middle of it', () => {
    const style = evaluateTemplateString(code);
    const effects = new EffectManager();
    style.run(state(0), effects);
    effects.triggerEffectAt('EFFECT_CLASH', 10);
    for (let ms = 10; ms <= 500; ms += 10) style.run(state(ms), effects);
    expect(style.getColor(0)).toEqual({ r: 0, g: 255, b: 0 });
  });

  it('leave out hits from before the style was loaded', () => {
    const style = evaluateTemplateString('Layers<Black,TransitionEffectL<TrConcat<TrInstant,Red,TrDelay<900>>,EFFECT_CLASH>>');
    const effects = new EffectManager();
    effects.triggerEffectAt('EFFECT_CLASH', 10);
    for (let ms = 500; ms <= 600; ms += 10) style.run(state(ms), effects);
    expect(style.getColor(0)).toEqual({ r: 0, g: 0, b: 0 });
  });
});
