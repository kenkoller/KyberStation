// ─── Functions ───
// Templates that produce a number, 0-32768 unless noted: motion, sound,
// time, shapes along the blade, arithmetic and effect-driven values.

import { BaseStyleTemplate } from '../BaseStyle.js';
import type { BladeState, EffectSystem, EffectType, LockupType, StyleTemplate } from '../types.js';
import { clamp, PROFFIE_MAX } from '../types.js';
import {
  arg, type Args, audioSample, type Bender, constant, currentEffect, effectArg, EffectDetector, type Factory,
  fract, type Frame, hump, int, need, overlap, perLed, random, single, smooth,
} from './core.js';
import { isLockupTypeTag } from './tags.js';

const MAX = PROFFIE_MAX;
/** Degrees per second that the engine's full swing stands for. */
const FULL_SWING = 500;

const v = (node: StyleTemplate) => node.getInteger(0);
const mod = (x: number, m: number) => (m === 0 ? 0 : ((x % m) + m) % m);

/** A function of other functions, LED by LED. */
const pure = (defaults: (number | null)[], f: (...x: number[]) => number): Factory => (args) => {
  const kids = defaults.map((d, i) => (d === null ? need(args, i, 'Function') : arg(args, i, d)));
  return perLed(kids, () => (led) => f(...kids.map((k) => k.getInteger(led))));
};

/** Adds or combines any number of functions. */
const variadic = (f: (a: number, b: number) => number): Factory => (args) => {
  need(args, 0, 'Function');
  return perLed(args, () => (led) => args.map((k) => k.getInteger(led)).reduce(f));
};

/** One value for the whole blade; `f` gets the argument values. */
const frameFn = (defaults: (number | null)[], make: () => (f: Frame, ...x: number[]) => number): Factory => (args) => {
  const kids = defaults.map((d, i) => (d === null ? need(args, i, 'Function') : arg(args, i, d)));
  const step = make();
  return single(kids, (f) => step(f, ...kids.map(v)));
};

// ─── Motion ───

const swingSpeed = frameFn([null], () => ({ state }, max) =>
  clamp((state.swingSpeed * FULL_SWING) / Math.max(1, max), 0, MAX));

/** How fast something changes per second, smoothed like the motion sensor. */
function rate(): (value: number, delta: number) => number {
  let last: number | null = null;
  let slope = 0;
  return (value, delta) => {
    if (last !== null && delta > 0) slope += ((value - last) * (1000 / delta) - slope) * 0.3;
    last = value;
    return slope;
  };
}

/** Compares the acceleration in radians per second squared to `max`. */
const swingAcceleration = frameFn([130], () => {
  const slope = rate();
  return ({ state, delta }, max) => {
    const accel = Math.abs(slope((state.swingSpeed / MAX) * FULL_SWING, delta)) * (Math.PI / 180);
    return clamp((accel * MAX) / Math.max(1, max), 0, MAX);
  };
});

const bladeAngle = frameFn([0, MAX], () => ({ state }, min, max) =>
  (max === min ? 0 : clamp(((state.bladeAngle - min) * MAX) / (max - min), 0, MAX)));

/** TwistAngle<N, Offset> goes up and down N times per turn of the hilt. */
const twistAngle = frameFn([2, 0], () => ({ state }, n, offset) => {
  const turn = 2 * (state.twistAngle - MAX / 2);
  const x = mod((turn + offset) * n, 0x10000);
  return x >= MAX ? 0x10000 - x : x;
});

/** Compares the acceleration in turns per second squared to `max`. */
const twistAcceleration = frameFn([90], () => {
  const speed = rate();
  const slope = rate();
  return ({ state, delta }, max) => {
    const accel = Math.abs(slope(speed(state.twistAngle / MAX, delta), delta));
    return clamp((accel * MAX) / Math.max(1, max), 0, MAX);
  };
});

// ─── Sound and battery ───

const noisySound = (gain: number) => frameFn([], () => ({ state, effects }) => clamp(audioSample(state, effects) * gain, 0, MAX));
const smoothSound = frameFn([], () => ({ state }) => clamp((state.soundLevel / MAX) * 12650, 0, MAX));

// ─── Waves over time ───

/** Position (0-1) of something turning `rpm` times a minute. */
function turning(): (f: Frame, rpm: number) => number {
  let pos = 0;
  return ({ delta }, rpm) => (pos = fract(pos + (delta / 60000) * rpm));
}

const sin = frameFn([null, 0, MAX], () => {
  const turn = turning();
  return (f, rpm, low, high) => (Math.sin(turn(f, rpm) * 2 * Math.PI) / 2 + 0.5) * (high - low) + low;
});
const saw = frameFn([null, 0, MAX], () => {
  const turn = turning();
  return (f, rpm, low, high) => low + turn(f, rpm) * (high - low);
});
const pulsing = frameFn([null], () => {
  const turn = turning();
  return (f, ms) => (Math.sin(turn(f, 60000 / Math.max(1, ms)) * 2 * Math.PI) + 1) * (MAX / 2);
});

const blinking = frameFn([null, null], () => {
  let start = 0;
  return ({ now }, ms, promille) => {
    if (ms <= 0) return 0;
    if (now - start > ms) start = now - start < 2 * ms ? start + ms : now;
    return ((now - start) * 1000) / ms <= promille ? 0 : MAX;
  };
});

const strobe = frameFn([null, null], () => {
  let on = false;
  let start = 0;
  return ({ now }, frequency, ms) => {
    const gap = Math.floor(1000 / Math.max(1, frequency)); // whole milliseconds, as in ProffieOS
    const timeout = on ? ms : gap;
    if (now - start > timeout) {
      start += timeout;
      if (now - start > ms + gap) start = now;
      on = !on;
    }
    return on ? MAX : 0;
  };
});

/** SequenceF<MsPerBit, Bits, Word…>: a blink pattern, 16 bits per word. */
const sequence: Factory = (args) => {
  const [ms, bits] = [Math.max(1, int(args, 0, 100)), int(args, 1, 1)];
  const words = args.slice(2).map(v);
  const length = Math.max(1, Math.min(bits, words.length * 16));
  return single([], ({ now }) => {
    const bit = Math.floor(now / ms) % length;
    return ((words[bit >> 4] ?? 0) >> (15 - (bit & 15))) & 1 ? MAX : 0;
  });
};

// ─── Randomness ───

/** Every LED a little off its neighbor, new each frame. */
const brownNoise: Factory = (args) => {
  const grade = need(args, 0, 'BrownNoiseF');
  return perLed([grade], ({ n }) => {
    const values = new Float32Array(n);
    let x = random(MAX);
    for (let led = 0; led < n; led++) {
      const g = grade.getInteger(led);
      x = clamp(x + random(g * 2 + 1) - g, 0, MAX);
      values[led] = x;
    }
    return (led) => values[clamp(led, 0, n - 1)];
  });
};

/** A value that wanders over time. */
const slowNoise = frameFn([null], () => {
  let x = random(MAX);
  let last = 0;
  return ({ now }, speed) => {
    let steps = Math.floor(now) - last;
    last = Math.floor(now);
    if (steps > 100) steps = 1;
    while (steps-- > 0) x = clamp(x + random(speed * 2 + 1) - speed, 0, MAX);
    return x;
  };
});

const randomPerLed: Factory = () => perLed([], ({ n }) => {
  const values = Array.from({ length: n }, () => random(MAX));
  return (led) => values[led] ?? 0;
});

const randomBlink: Factory = (args) => {
  const millihz = need(args, 0, 'RandomBlinkF');
  let bits: boolean[] = [];
  let last = -Infinity;
  return perLed([millihz], ({ n, now }) => {
    if (now - last > 1e6 / Math.max(1, v(millihz)) || bits.length !== n) {
      last = now;
      bits = Array.from({ length: n }, () => Math.random() < 0.5);
    }
    return (led) => (bits[led] ? MAX : 0);
  });
};

const humpFlicker: Factory = (args) => {
  const width = need(args, 0, 'HumpFlickerFX');
  return perLed([width], ({ n }) => {
    const pos = random(n);
    return (led) => clamp((Math.abs(led - pos) * MAX) / Math.max(1, width.getInteger(led)), 0, MAX);
  });
};

/** Sparks that appear at random and spread out as they fade. */
const sparkle: Factory = (args) => {
  const [chance, intensity] = [int(args, 0, 300), int(args, 1, 1024)];
  let heat: number[] = [];
  let last = 0;
  return perLed([], ({ n, now }) => {
    if (heat.length !== n) heat = new Array(n).fill(0);
    if (now - last > 50) last = now - 10;
    for (; now - last >= 10; last += 10) {
      const before = heat;
      heat = before.map((h, i) => ((before[i - 1] ?? 0) + (before[i + 1] ?? 0)) * 0.195 + h * 0.557);
      if (random(1000) < chance) heat[random(n)] += intensity;
    }
    return (led) => clamp(heat[led] ?? 0, 0, 256) * 128;
  });
};

// ─── Shapes along the blade ───

const at = (led: number, n: number) => (led * MAX) / n;

const bump: Factory = (args) => {
  const [pos, width] = [need(args, 0, 'Bump'), arg(args, 1, 16385)];
  return perLed([pos, width], ({ n }) => {
    const [center, size] = [v(pos), v(width)];
    if (size === 0) return () => 0;
    return (led) => hump((Math.abs(at(led, n) - center) * 64) / Math.abs(size)) * 32640;
  });
};

const smoothStep: Factory = (args) => {
  const [pos, width] = [need(args, 0, 'SmoothStep'), arg(args, 1, 0)];
  return perLed([pos, width], ({ n }) => {
    const [center, size] = [v(pos), v(width)];
    if (size === 0) return (led) => (at(led, n) > center ? MAX : 0);
    return (led) => smooth((at(led, n) - (center - size / 2)) / size) * MAX;
  });
};

const centerDist: Factory = (args) => {
  const center = arg(args, 0, 16384);
  return perLed([center], ({ n }) => (led) => Math.abs(at(led, n) - center.getInteger(led)));
};

const linearSection: Factory = (args) => {
  const [pos, size] = [need(args, 0, 'LinearSectionF'), need(args, 1, 'LinearSectionF')];
  return perLed([pos, size], ({ n }) => {
    const [from, to] = [v(pos) - v(size) / 2, v(pos) + v(size) / 2].map((x) => (clamp(x, 0, MAX) * n) / MAX);
    return (led) => overlap(from, to, led) * MAX;
  });
};

const circularSection: Factory = (args) => {
  const [pos, size] = [need(args, 0, 'CircularSectionF'), need(args, 1, 'CircularSectionF')];
  return perLed([pos, size], ({ n }) => {
    const [p, s] = [v(pos), v(size)];
    if (s >= MAX) return () => MAX;
    if (s <= 0) return () => 0;
    const [from, to] = [(mod(p - s / 2, MAX) * n) / MAX, (mod(p + s / 2, MAX) * n) / MAX];
    return (led) => MAX * (from <= to
      ? overlap(from, to, led)
      : overlap(0, to, led) + overlap(from, n, led));
  });
};

const ramp: Factory = () => perLed([], ({ n }) => (led) => at(led, n));

// ─── Following another value ───

/** How far a value gets in one frame. ProffieOS counts in whole numbers and drops the rest. */
const stepOf = (delta: number, speed: number) => Math.trunc((Math.min(delta, 1000) * speed) / 1000);

const changeSlowly = frameFn([null, null], () => {
  // ProffieOS leaves the first value unset. Start where it is heading.
  let x: number | null = null;
  return ({ delta }, target, speed) => {
    x ??= target;
    const step = stepOf(delta, speed);
    x = Math.abs(target - x) < step ? target : x + Math.sign(target - x) * step;
    return x;
  };
});

const holdPeak = frameFn([null, null, null], () => {
  let x = 0;
  let peakAt = 0;
  return ({ now, delta }, value, hold, speed) => {
    if (now - peakAt > hold) x -= stepOf(delta, speed);
    if (value > x) [x, peakAt] = [value, now];
    return x;
  };
});

// ─── On and off ───

const ifon: Factory = (args) => {
  const [on, off] = [need(args, 0, 'Ifon'), need(args, 1, 'Ifon')];
  return perLed([on, off], ({ state }) => (led) => (state.isOn ? on : off).getInteger(led));
};

const onSpark = frameFn([200], () => {
  let wasOn = false;
  let since = -Infinity;
  return ({ state, now }, ms) => {
    if (state.isOn && !wasOn) since = now;
    wasOn = state.isOn;
    return now - since < ms ? MAX - (MAX * (now - since)) / ms : 0;
  };
});

/** How far the blade is out, for InOutHelper. */
export const inOutFunc: Factory = frameFn([null, null], () => {
  let extension = 0;
  return ({ state, delta }, outMs, inMs) => {
    if (state.isOn) extension = extension === 0 ? 1e-5 : Math.min(1, extension + delta / Math.max(1, outMs));
    else extension = Math.max(0, extension - delta / Math.max(1, inMs));
    return extension * MAX;
  };
});

/** The dark part of the blade beyond how far it is out. */
export const inOutHelper: Factory = (args) => {
  const extension = need(args, 0, 'InOutHelperF');
  return perLed([extension], ({ n }) => {
    const out = (v(extension) / MAX) * n;
    return (led) => MAX * (1 - clamp(out - led, 0, 1));
  });
};

// ─── Effects ───

/** BlastF<FadeoutMs, WaveSize, WaveMs, Effect> */
export const blast: Factory = (args) => {
  const [fadeout, size, waveMs] = [int(args, 0, 200), int(args, 1, 100), int(args, 2, 400)];
  const type = effectArg(args, 3, 'EFFECT_BLAST');
  return perLed([], ({ n, now, effects }) => {
    const live = effects.getEffects(type).filter((e) => now - e.startTimeMs < fadeout);
    return (led) => Math.min(MAX, live.reduce((sum, e) => {
      const age = now - e.startTimeMs;
      const distance = Math.abs(e.location / MAX - led / n);
      return sum + hump(Math.floor(Math.abs(distance - age / waveMs) * size)) * (1 - age / fadeout) * 32640;
    }, 0));
  });
};

export const blastFadeout: Factory = (args) => {
  const fadeout = int(args, 0, 250);
  const type = effectArg(args, 1, 'EFFECT_BLAST');
  return single([], ({ now, effects }) => Math.min(MAX, effects.getEffects(type)
    .reduce((sum, e) => sum + Math.max(0, 1 - (now - e.startTimeMs) / fadeout) * MAX, 0)));
};

/** A ripple around the spot that was hit. */
export const originalBlast: Factory = (args) => {
  const type = effectArg(args, 0, 'EFFECT_BLAST');
  return perLed([], ({ n, now, effects }) => (led) => MAX * Math.min(1, effects.getEffects(type).reduce((sum, e) => {
    const x = (e.location / MAX - led / n) * 30;
    const t2 = (0.5 + (now - e.startTimeMs) / 200) ** 2;
    return sum + (x === 0 ? 2 / t2 : Math.max(0, (2 * Math.sin(x / t2)) / x));
  }, 0)));
};

const effectFn = (index: number, fallback: EffectType, make: (type: EffectType, args: Args) => StyleTemplate): Factory =>
  (args) => make(effectArg(args, index, fallback), args);

const effectPulse = effectFn(0, 'EFFECT_CLASH', (type) => {
  const detector = new EffectDetector(type);
  return single([], ({ state, effects }) => (detector.detect(state, effects) ? MAX : 0));
});

const lockupPulse: Factory = (args) => {
  const type: LockupType = isLockupTypeTag(args[0]) ? args[0].getTag() : 'LOCKUP_NORMAL';
  return single([], ({ effects }) => (effects.lockupType === type ? MAX : 0));
};

const effectRandom = effectFn(0, 'EFFECT_BLAST', (type) => {
  const detector = new EffectDetector(type);
  let x = 0;
  return single([], ({ state, effects }) => {
    if (detector.detect(state, effects)) x = random(MAX);
    return x;
  });
});

/** The named effect's latest event, or the one that set off this layer. */
const eventOf = (args: Args) => {
  const detector = args[0] ? new EffectDetector(effectArg(args, 0, 'EFFECT_CLASH')) : null;
  return (effects: EffectSystem) => (detector ? detector.find(effects) : currentEffect());
};

const effectPosition: Factory = (args) => {
  const find = eventOf(args);
  return single([], ({ effects }) => find(effects)?.location ?? 0);
};

/** Milliseconds, not 0-32768. */
const timeSinceEffect: Factory = (args) => {
  const find = eventOf(args);
  let start = 0;
  return single([], ({ now, effects }) => {
    start = find(effects)?.startTimeMs ?? start;
    return Math.min(1e6, now - start);
  });
};

/** Used when the sound's length isn't known. */
const TYPICAL_SOUND_MS = 500;

/** WavLen<Effect>: milliseconds, keeps the last sound's length. */
const wavLen: Factory = (args) => {
  const find = eventOf(args);
  let length = 0;
  return single([], ({ effects }) => {
    const event = find(effects);
    if (event) length = event.soundMs ?? TYPICAL_SOUND_MS;
    return length;
  });
};

/** Trigger<Effect, FadeInMs, SustainMs, FadeOutMs, DelayMs> */
const trigger = effectFn(0, 'EFFECT_CLASH', (type, args) => {
  const [fadeIn, sustain, fadeOut, delay] = [1, 2, 3, 4].map((i) => arg(args, i, 0));
  const detector = new EffectDetector(type);
  let start = -Infinity;
  return single([fadeIn, sustain, fadeOut, delay], ({ state, now, effects }) => {
    if (detector.detect(state, effects)) start = now;
    let t = now - start - v(delay);
    if (t < 0) return 0;
    if (t < v(fadeIn)) return (t * MAX) / v(fadeIn);
    t -= v(fadeIn);
    if (t < v(sustain)) return MAX;
    t -= v(sustain);
    return t < v(fadeOut) ? MAX - (t * MAX) / v(fadeOut) : 0;
  });
});

/** ClashImpactF<Min, Range>: how hard the last clash was, both in 1/100 g. */
const clashImpact = frameFn([200, 1600], () => ({ effects }, min, range) =>
  clamp(((effects.clashStrength * 100 - min) * MAX) / Math.max(1, range), 0, MAX));

// ─── Counting ───

/** IncrementWithReset<Pulse, Reset, Max, Step> */
const increment = frameFn([null, 0, MAX, 1], () => {
  let x = 0;
  return (_f, pulse, reset, max, step) => {
    if (reset) x = 0;
    if (pulse) x = Math.min(x + step, max);
    return x;
  };
});
const incrementModulo = frameFn([null, MAX, 1], () => {
  let x = 0;
  return (_f, pulse, max, step) => (x = pulse ? mod(x + step, max) : x);
});
const thresholdPulse = frameFn([null, MAX, 66], () => {
  let above = false;
  return (_f, x, threshold, hysteresis) => {
    if (above) {
      if (x < (threshold * hysteresis) / 100) above = false;
    } else if (x >= threshold) {
      above = true;
      return MAX;
    }
    return 0;
  };
});

/** IntSelect<F, N…> */
const intSelect: Factory = (args) => {
  const [f, ...options] = args;
  if (options.length === 0) throw new Error('IntSelect needs values to choose from');
  return perLed(args, () => (led) => options[mod(v(f), options.length)].getInteger(led));
};

// ─── Arithmetic ───

/** Mult<F, G…> multiplies fractions of 32768. */
const mult = variadic((a, b) => (a * b) / MAX);

// ─── Bending time ───
// A duration that a transition runs through unevenly.

class BentTime extends BaseStyleTemplate implements Bender {
  constructor(private readonly ms: StyleTemplate, private readonly curve: (x: number) => number,
    private readonly kids: StyleTemplate[] = []) {
    super();
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.ms.run(state, effects);
    for (const kid of this.kids) kid.run(state, effects);
  }

  getInteger(led: number): number {
    return this.ms.getInteger(led);
  }

  bend(x: number): number {
    const inner = this.ms as unknown as Partial<Bender>;
    return this.curve(inner.bend ? inner.bend(x) : x);
  }

  getChildren(): StyleTemplate[] {
    return [this.ms, ...this.kids];
  }
}

const bendTime = (inverse: boolean): Factory => (args) => {
  const power = need(args, 1, 'BendTimePow');
  const exponent = () => v(power) / MAX;
  return new BentTime(need(args, 0, 'BendTimePow'), inverse
    ? (x) => 1 - (1 - x) ** exponent()
    : (x) => x ** exponent(), [power]);
};
const reverseTime: Factory = (args) => new BentTime(need(args, 0, 'ReverseTime'), (x) => 1 - x);

// ─── Fixed values ───
// Things the preview has no input for.

const fixed = (value: number): Factory => () => constant(value);
const intValue: Factory = (args) => constant(int(args, 0, 0));
const intArg: Factory = (args) => args[1] ?? constant(0);

const isLessThan = pure([null, null], (a, b) => (a < b ? MAX : 0));
const isGreaterThan = pure([null, null], (a, b) => (a > b ? MAX : 0));
/** Whole numbers, as on the saber: it decides how fast a slow `Saw` turns. */
const scale = pure([null, 0, MAX], (x, a, b) => Math.floor((Math.floor(x) * (b - a)) / MAX) + a);

export const FUNCTIONS: Record<string, Factory> = {
  Int: intValue, IntArg: intArg,
  Scale: scale,
  InvertF: pure([null], (x) => MAX - x),
  Sum: variadic((a, b) => a + b),
  Subtract: variadic((a, b) => a - b),
  Mult: mult,
  Divide: variadic((a, b) => (b === 0 ? 0 : Math.trunc(a / b))),
  Percentage: pure([null, null], (x, percent) => (x * percent) / 100),
  ModF: pure([null, null], mod),
  ClampF: pure([null, 0, MAX], clamp), ClampFX: pure([null, 0, MAX], clamp),
  IsLessThan: isLessThan,
  IsGreaterThan: isGreaterThan,
  IsBetween: pure([null, null, null], (x, low, high) => (x > low && x < high ? MAX : 0)),
  LayerFunctions: variadic((a, b) => MAX - ((MAX - a) * (MAX - b)) / MAX),
  IntSelect: intSelect, IntSelectX: intSelect,

  SwingSpeed: swingSpeed, SwingSpeedX: swingSpeed,
  SwingAcceleration: swingAcceleration,
  BladeAngle: bladeAngle, BladeAngleX: bladeAngle,
  TwistAngle: twistAngle, TwistAcceleration: twistAcceleration,

  SoundLevel: smoothSound, SmoothSoundLevel: smoothSound,
  NoisySoundLevel: noisySound(3), NoisySoundLevelCompat: noisySound(8),
  BatteryLevel: frameFn([], () => ({ state }) => state.batteryLevel),
  VolumeLevel: fixed(MAX),
  Variation: frameFn([], () => ({ state }) => state.variation),
  AltF: fixed(0), SyncAltToVarianceF: fixed(0),

  Sin: sin, Saw: saw, PulsingF: pulsing,
  BlinkingF: blinking, BlinkingFX: blinking,
  StrobeF: strobe, StrobeFX: strobe,
  SequenceF: sequence,

  BrownNoiseF: brownNoise, BrownNoiseFX: brownNoise,
  SlowNoise: slowNoise,
  RandomF: frameFn([], () => () => random(MAX)),
  RandomPerLEDF: randomPerLed,
  RandomBlinkF: randomBlink, RandomBlinkFX: randomBlink,
  HumpFlickerF: humpFlicker, HumpFlickerFX: humpFlicker,
  SparkleF: sparkle,

  Bump: bump, SmoothStep: smoothStep, RampF: ramp,
  CenterDistF: centerDist, LinearSectionF: linearSection, CircularSectionF: circularSection,

  ChangeSlowly: changeSlowly, HoldPeakF: holdPeak,
  Ifon: ifon, OnSparkF: onSpark, OnSparkFX: onSpark, OnsparkF: onSpark,
  InOutFunc: inOutFunc, InOutFuncX: inOutFunc, InOutHelperF: inOutHelper,

  BlastF: blast, BlastFadeoutF: blastFadeout, OriginalBlastF: originalBlast,
  EffectPulseF: effectPulse, EffectPulse: effectPulse, LockupPulseF: lockupPulse,
  EffectRandomF: effectRandom, EffectPosition: effectPosition,
  TimeSinceEffect: timeSinceEffect,
  Trigger: trigger, TriggerX: trigger,
  ClashImpactF: clashImpact, ClashImpactFX: clashImpact,
  WavLen: wavLen, WavNum: fixed(0),
  IgnitionTime: (a) => constant(int(a, 0, 300)), RetractionTime: (a) => constant(int(a, 0, 500)),

  IncrementWithReset: increment,
  EffectIncrementF: ([type, max, step]) => incrementModulo([effectPulse([type]), max ?? constant(MAX), step ?? constant(1)]),
  IncrementModuloF: incrementModulo, IncrementModulo: incrementModulo,
  ThresholdPulseF: thresholdPulse,
  IncrementF: ([f, threshold, max, step, hysteresis]) => incrementModulo([
    thresholdPulse([f, threshold ?? constant(MAX), hysteresis ?? constant(66)]), max ?? constant(MAX), step ?? constant(1)]),

  BendTimePow: bendTime(false), BendTimePowX: bendTime(false),
  BendTimePowInv: bendTime(true), BendTimePowInvX: bendTime(true),
  ReverseTime: reverseTime, ReverseTimeX: reverseTime,

  // Sensors and blaster props the preview can't simulate.
  BulletCountF: fixed(0), BulletCount: fixed(0), BlasterChargeF: fixed(MAX), BlasterCharge: fixed(MAX),
  BlasterModeF: fixed(0), MarbleF: fixed(0), SliceF: fixed(0), AnalogReadPinF: fixed(0), ReadPinF: fixed(0),
};
