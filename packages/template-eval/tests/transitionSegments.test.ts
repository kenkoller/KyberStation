// ─── TrConcat, Sin and friends behave as in ProffieOS ───

import { describe, it, expect } from 'vitest';
import { CLEAR, EffectManager, evaluateTemplateString, PROFFIE_MAX, Transition } from '../src/index';
import type { BladeState, StyleTemplate } from '../src/index';

const LEDS = 100;

function state(timeMs: number, overrides: Partial<BladeState> = {}): BladeState {
  return {
    isOn: true,
    numLeds: LEDS,
    timeMs,
    deltaMsF: 10,
    swingSpeed: 0,
    bladeAngle: 16384,
    twistAngle: 16384,
    soundLevel: 0,
    batteryLevel: PROFFIE_MAX,
    variation: 0,
    ...overrides,
  };
}

/** Run `tr` in 10 ms frames up to and including `until`. */
function step(tr: StyleTemplate, from: number, until: number, effects = new EffectManager()): void {
  for (let t = from; t <= until; t += 10) tr.run(state(t), effects);
}

const RED = { r: 255, g: 0, b: 0 };
const BLUE = { r: 0, g: 0, b: 255 };

/** A transition that starts with the next frame. */
function transition(code: string): Transition {
  const tr = evaluateTemplateString(code) as Transition;
  tr.begin();
  return tr;
}

describe('TrConcat', () => {
  const at = (code: string, ms: number, led = 50) => {
    const tr = transition(code);
    step(tr, 0, ms);
    const { r, g, b } = tr.blend(RED, BLUE, led);
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b), tr };
  };

  it('runs A → middle color → B, each at its own pace', () => {
    const code = 'TrConcat<TrFade<100>,Rgb<0,255,0>,TrFade<200>>';
    const half = at(code, 50);
    expect(half.r).toBeCloseTo(128, -1.2);
    expect(half.g).toBeCloseTo(128, -1.2);
    expect(half.b).toBe(0);
    const second = at(code, 200);
    expect(second.r).toBe(0);
    expect(second.g).toBeGreaterThan(90);
    expect(second.b).toBeGreaterThan(90);
    const done = at(code, 350);
    expect(done).toMatchObject({ r: 0, g: 0, b: 255 });
    expect(done.tr.done).toBe(true);
  });

  it('without a middle color restarts from A, as the firmware does', () => {
    const code = 'TrConcat<TrFade<100>,TrFade<100>>';
    expect(at(code, 90).b).toBeGreaterThan(200);
    expect(at(code, 120).r).toBeGreaterThan(200);
  });

  it('plays again from the first segment when restarted', () => {
    const tr = evaluateTemplateString(
      'TransitionEffectL<TrConcat<TrInstant,Rgb<0,255,0>,TrFade<100>>,EFFECT_BLAST>',
    );
    const effects = new EffectManager();
    step(tr, 0, 100, effects);
    for (const start of [200, 600]) {
      effects.triggerEffectAt('EFFECT_BLAST', start);
      step(tr, start, start + 20, effects);
      expect(tr.getColor(50).g).toBeGreaterThan(150);
      step(tr, start + 30, start + 200, effects);
      expect(tr.getColor(50)).toEqual(CLEAR);
    }
  });
});

describe('TransitionEffectL', () => {
  const PREON = 'TransitionEffectL<TrConcat<TrInstant,Rgb<0,255,0>,TrFade<100>>,EFFECT_PREON>';

  it('answers only to its own effect', () => {
    const layer = evaluateTemplateString(PREON);
    const effects = new EffectManager();
    step(layer, 0, 50, effects);
    effects.triggerEffectAt('EFFECT_CLASH', 60);
    step(layer, 60, 80, effects);
    expect(layer.getColor(0).g).toBe(0);
    effects.triggerEffectAt('EFFECT_PREON', 90);
    step(layer, 90, 110, effects);
    expect(layer.getColor(0).g).toBeGreaterThan(150);
  });

  it('does not replay an effect from before the style was loaded', () => {
    const effects = new EffectManager();
    effects.triggerEffectAt('EFFECT_PREON', 100);
    const layer = evaluateTemplateString(PREON);
    layer.run(state(5000), effects);
    layer.run(state(5010), effects);
    expect(layer.getColor(0).g).toBe(0);
  });

  it('accepts the pre-OS7 COLOR, in, out, EFFECT form', () => {
    const layer = evaluateTemplateString(
      'TransitionEffectL<Rgb<0,255,0>,TrInstant,TrFade<100>,EFFECT_PREON>',
    );
    const effects = new EffectManager();
    step(layer, 0, 50, effects);
    effects.triggerEffectAt('EFFECT_PREON', 60);
    step(layer, 60, 80, effects);
    expect(layer.getColor(0).g).toBeGreaterThan(150);
  });
});

describe('Sin', () => {
  it('takes cycles per minute', () => {
    const sin = evaluateTemplateString('Sin<Int<60>>');
    const value = (ms: number) => {
      sin.run(state(ms, { deltaMsF: 0 }), new EffectManager());
      return sin.getInteger(0);
    };
    expect(value(0)).toBeCloseTo(16384, -2);
    expect(value(250)).toBeCloseTo(32768, -2);
    expect(value(750)).toBeCloseTo(0, -2);
    expect(value(1000)).toBeCloseTo(16384, -2);
  });
});

describe('SmoothStep<Pos, Width>', () => {
  const lit = (code: string) => {
    const f = evaluateTemplateString(code);
    f.run(state(0), new EffectManager());
    return [5, 45, 55, 95].map((led) => f.getInteger(led));
  };

  it('is 0 at the hilt and full at the tip, centered on Pos', () => {
    const [hilt, below, above, tip] = lit('SmoothStep<Int<16384>,Int<16384>>');
    expect(hilt).toBe(0);
    expect(tip).toBe(PROFFIE_MAX);
    expect(below).toBeLessThan(16384);
    expect(above).toBeGreaterThan(16384);
  });

  it('is a hard step at width 0 and flips with a negative width', () => {
    expect(lit('SmoothStep<Int<16384>,Int<0>>')).toEqual([0, 0, PROFFIE_MAX, PROFFIE_MAX]);
    const [hilt, , , tip] = lit('SmoothStep<Int<16384>,Int<-16384>>');
    expect(hilt).toBe(PROFFIE_MAX);
    expect(tip).toBe(0);
  });
});

describe('event functions', () => {
  it('Trigger fades in, holds and fades out', () => {
    const f = evaluateTemplateString('Trigger<EFFECT_FORCE,Int<100>,Int<200>,Int<100>>');
    const effects = new EffectManager();
    const at = (t: number) => {
      f.run(state(t), effects);
      return f.getInteger(0) / PROFFIE_MAX;
    };
    expect(at(0)).toBe(0);
    effects.triggerEffectAt('EFFECT_FORCE', 10);
    expect(at(10)).toBe(0);
    expect(at(60)).toBeCloseTo(0.5, 1);
    expect(at(200)).toBe(1);
    expect(at(360)).toBeCloseTo(0.5, 1);
    expect(at(500)).toBe(0);
  });

  it('EffectPulseF<EFFECT> is on for one frame', () => {
    const f = evaluateTemplateString('EffectPulseF<EFFECT_USER6>');
    const effects = new EffectManager();
    const at = (t: number) => {
      f.run(state(t), effects);
      return f.getInteger(0);
    };
    expect(at(0)).toBe(0);
    effects.triggerEffectAt('EFFECT_USER6', 5);
    expect(at(10)).toBe(PROFFIE_MAX);
    expect(at(20)).toBe(0);
  });
});

describe('layers', () => {
  it('AlphaL<Black, F> darkens what is below it', () => {
    const style = evaluateTemplateString('Layers<Rgb<200,200,200>,AlphaL<Black,Int<16384>>>');
    style.run(state(0), new EffectManager());
    expect(style.getColor(0).r).toBeCloseTo(100, -0.5);
  });

  it('LockupTrL plays a TrConcat begin transition', () => {
    const layer = evaluateTemplateString(
      'LockupTrL<Rgb<255,0,0>,TrConcat<TrFade<100>,Rgb<0,255,0>,TrFade<100>>,TrInstant,SaberBase::LOCKUP_NORMAL>',
    );
    const effects = new EffectManager();
    step(layer, 0, 50, effects);
    effects.lockupType = 'LOCKUP_NORMAL';
    step(layer, 60, 150, effects);
    expect(layer.getColor(0).g).toBeGreaterThan(180);
    step(layer, 160, 400, effects);
    expect(layer.getColor(0)).toEqual({ r: 255, g: 0, b: 0 });
  });

  it('evaluates templates written with empty brackets', () => {
    for (const code of ['BladeAngle<>', 'TwistAngle<>', 'ClashImpactF<>', 'SwingAcceleration<>']) {
      const f = evaluateTemplateString(code);
      expect(() => f.run(state(0), new EffectManager())).not.toThrow();
    }
  });

  it('CLEAR stays invisible through any transition', () => {
    const tr = transition('TrFade<100>');
    step(tr, 0, 50);
    expect(tr.blend(CLEAR, CLEAR, 0)).toEqual(CLEAR);
  });
});

describe('Stripes', () => {
  // What ProffieOS renders for Stripes<2000, 0, Red, Green, Blue>.
  const FIRMWARE: Record<number, [number, number, number]> = {
    0: [0, 0, 221],
    4: [147, 0, 108],
    8: [241, 0, 0],
    16: [162, 90, 0],
    20: [18, 211, 0],
    24: [0, 255, 0],
    32: [0, 81, 169],
    44: [116, 0, 139],
  };

  it.each(['Stripes<2000,0,Red,Green,Blue>', 'StripesX<Int<2000>,Int<0>,Red,Green,Blue>'])(
    '%s matches the firmware',
    (code) => {
      const style = evaluateTemplateString(code);
      style.run(state(10), new EffectManager());
      for (const [led, [r, g, b]] of Object.entries(FIRMWARE)) {
        const c = style.getColor(Number(led));
        expect(Math.abs(c.r - r) + Math.abs(c.g - g) + Math.abs(c.b - b), `LED ${led}`).toBeLessThan(4);
      }
    },
  );

  it('moves SPEED / 333 / 1024 units per microsecond toward the hilt', () => {
    const effects = new EffectManager();
    const style = evaluateTemplateString('Stripes<50000,341,Red,Green,Blue>'); // 1 unit per LED
    style.run(state(10), effects);
    const before = style.getColor(120);
    style.run(state(110), effects);
    const after = style.getColor(20);
    expect(Math.abs(after.r - before.r)).toBeLessThan(3);
    expect(before.r).toBeGreaterThan(100);
  });
});

describe('Edit Mode argument constants', () => {
  it('render the default color', () => {
    const style = evaluateTemplateString('RgbArg<BASE_COLOR_ARG,Rgb<10,20,30>>');
    style.run(state(0), new EffectManager());
    expect(style.getColor(0)).toMatchObject({ r: 10, g: 20, b: 30 });
  });

  it('leave other unknown names an error', () => {
    expect(() => evaluateTemplateString('NoSuchTemplate')).toThrow(/Unknown template/);
  });
});
