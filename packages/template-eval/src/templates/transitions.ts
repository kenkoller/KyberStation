// ─── Transitions ───
// `TrFade<300>` and friends: how one color turns into another.

import type { BladeState, Color, EffectSystem, StyleTemplate } from '../types.js';
import { PROFFIE_MAX } from '../types.js';
import {
  ANY_KIND, arg, type Args, type Bound, constant, convert, type Factory, fract, hump, int, type Kind, kindOf, mix,
  mixedKind, need, overlap, random, smooth, TimedTransition, Transition,
} from './core.js';

function transitionArg(args: Args, i: number, name: string): Transition {
  const tr = need(args, i, name);
  if (!(tr instanceof Transition)) throw new Error(`${name} expects a transition as argument ${i + 1}`);
  return tr;
}

/** The transition in argument `i`; instant when left out. */
export function optionalTransition(args: Args, i: number, name: string): Transition {
  return args[i] ? transitionArg(args, i, name) : new InstantTransition();
}

class InstantTransition extends Transition {
  begin(): void { /* nothing to start */ }
  get done(): boolean { return true; }
  blend(_from: Color, to: Color): Color { return to; }
  bind(_from: Kind, to: Kind): Bound { return { kind: to, blend: this.blend }; }
}

// ─── Simple blends ───

/** A transition that mixes the two colors by an amount per frame and LED. */
function blender(
  args: Args,
  kids: StyleTemplate[],
  amount: (progress: number, n: number) => (led: number) => number,
): Transition {
  return new TimedTransition(need(args, 0, 'Transition'), kids, (progress, { n }) => {
    const at = amount(progress, n);
    return (from, to, led) => mix(from, to, at(led));
  });
}

const fadeTr: Factory = (a) => blender(a, [], (p) => () => p);
const smoothFade: Factory = (a) => blender(a, [], (p) => () => smooth(p));
const wipe: Factory = (a) => blender(a, [], (p, n) => (led) => overlap(0, p * n, led));
const wipeIn: Factory = (a) => blender(a, [], (p, n) => (led) => overlap(n - p * n, n, led));
const delay: Factory = (a) => new TimedTransition(need(a, 0, 'TrDelay'), [], (_p, { over }) => (from, to) => (over ? to : from));

const centerWipe: Factory = (a) => {
  const pos = arg(a, 1, 16384);
  return blender(a, [pos], (p, n) => {
    const center = (pos.getInteger(0) / PROFFIE_MAX) * n;
    return (led) => overlap(center * (1 - p), center + (n - center) * p, led);
  });
};

const centerWipeIn: Factory = (a) => {
  const pos = arg(a, 1, 16384);
  return blender(a, [pos], (p, n) => {
    const center = (pos.getInteger(0) / PROFFIE_MAX) * n;
    return (led) => 1 - overlap(center * p, n - (n - center) * p, led);
  });
};

const boing: Factory = (a) => {
  const swings = int(a, 1, 1) * 2 + 1;
  return blender(a, [], (p) => {
    const x = p * swings;
    const there = fract(x / 2) * 2;
    const t = p >= 1 ? 1 : there <= 1 ? there : 2 - there;
    return () => t;
  });
};

const blink: Factory = (a) => {
  const count = int(a, 1, 1);
  const width = arg(a, 2, 16384);
  return blender(a, [width], (p) => {
    const showsOld = fract(p * count) < width.getInteger(0) / PROFFIE_MAX;
    return () => (showsOld ? 0 : 1);
  });
};

const colorCycle: Factory = (a) => {
  const [startRpm, endRpm] = [int(a, 1, 0), int(a, 2, 6000)];
  let pos = 0;
  let last = -Infinity;
  return new TimedTransition(need(a, 0, 'TrColorCycle'), [], (p, { n, now }) => {
    // Measured from the last frame it ran, also when that was the ignition
    // before this one. ProffieOS takes a break of over a second for none.
    const passed = now - last;
    last = now;
    if (passed >= 0 && passed <= 1000) pos = fract(pos + (passed / 60000) * (startRpm * (1 - p) + endRpm * p));
    const [start, end] = [pos * n, fract(pos + p) * n];
    return (from, to, led) => {
      if (p >= 1) return to;
      if (p <= 0) return from;
      return mix(from, to, start <= end
        ? overlap(start, end, led)
        : overlap(0, end, led) + overlap(start, n, led));
    };
  });
};

// ─── Waves and sparks ───

/** A bright ring of `paint` moving away from a point. */
function ring(paint: StyleTemplate, n: number, center: number, size: number, offset: number, strength: number) {
  return (from: Color, _to: Color, led: number): Color => {
    const distance = Math.abs(center - Math.floor((led * PROFFIE_MAX) / n));
    const x = Math.floor((Math.abs(distance - offset) * size) / PROFFIE_MAX);
    const amount = hump(x) * strength;
    return amount > 0 ? mix(from, paint.getColor(led), amount) : from;
  };
}

/** TrWaveX<Color, FadeoutMs, Size, Ms, Center> */
const wave: Factory = (a) => {
  const [paint, size, ms, center] = [need(a, 0, 'TrWaveX'), arg(a, 2, 100), arg(a, 3, 400), arg(a, 4, 16384)];
  let [heldSize, heldCenter] = [0, 0];
  return new TimedTransition(arg(a, 1, 200), [paint, size, ms, center], (p, { n, elapsed, first }) => {
    if (first) [heldSize, heldCenter] = [size.getInteger(0), center.getInteger(0)];
    const offset = (elapsed * PROFFIE_MAX) / Math.max(1, ms.getInteger(0));
    return ring(paint, n, heldCenter, heldSize, offset, 1 - p);
  }, paint);
};

/** TrSparkX<Color, Size, Ms, Center> */
const spark: Factory = (a) => {
  const [paint, size, center] = [need(a, 0, 'TrSparkX'), arg(a, 1, 100), arg(a, 3, 16384)];
  let [heldSize, heldCenter] = [0, 0];
  return new TimedTransition(arg(a, 2, 400), [paint, size, center], (p, { n, first }) => {
    if (first) [heldSize, heldCenter] = [size.getInteger(0), center.getInteger(0)];
    return ring(paint, n, heldCenter, heldSize, p * PROFFIE_MAX, 1);
  }, paint);
};

// ─── Combinations ───

/** One transition after another, with an optional color in between. */
class Concat extends Transition {
  private inFirst = false;

  constructor(
    private readonly a: Transition,
    private readonly middle: StyleTemplate | null,
    private readonly b: Transition,
  ) {
    super();
  }

  begin(): void {
    this.a.begin();
    this.inFirst = true;
  }

  get done(): boolean {
    return !this.inFirst && this.b.done;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.middle?.run(state, effects);
    if (this.inFirst) {
      this.a.run(state, effects);
      if (!this.a.done) return;
      this.inFirst = false;
      this.b.begin();
    }
    this.b.run(state, effects);
  }

  blend(from: Color, to: Color, led: number): Color {
    if (!this.middle) return (this.inFirst ? this.a : this.b).blend(from, to, led);
    if (this.done) return to;
    const between = this.middle.getColor(led);
    return this.inFirst ? this.a.blend(from, between, led) : this.b.blend(between, to, led);
  }

  bind(from: Kind, to: Kind): Bound {
    const { middle } = this;
    const between = middle ? kindOf(middle) : null;
    const [a, b] = [this.a.bind(from, between ?? to), this.b.bind(between ?? from, to)];
    const stages = mixedKind(a.kind, b.kind);
    const kind = middle ? mixedKind(to, stages) : stages;
    return {
      kind,
      blend: (x, y, led) => {
        if (middle && this.done) return convert(y, to, kind);
        const c = middle?.getColor(led);
        return this.inFirst
          ? convert(a.blend(x, c ?? y, led), a.kind, kind)
          : convert(b.blend(c ?? x, y, led), b.kind, kind);
      },
    };
  }

  getChildren(): StyleTemplate[] {
    return this.middle ? [this.a, this.middle, this.b] : [this.a, this.b];
  }
}

const concat = (args: Args): Transition => {
  const first = transitionArg(args, 0, 'TrConcat');
  if (args.length === 1) return first;
  if (args[1] instanceof Transition) return new Concat(first, null, concat(args.slice(1)));
  if (args.length === 2) throw new Error('TrConcat needs a transition after its last color');
  return new Concat(first, args[1], concat(args.slice(2)));
};

/** Several transitions at once. */
class Join extends Transition {
  constructor(
    private readonly all: Transition[],
    /** TrJoinR chains the end colors instead of the start colors. */
    private readonly reversed: boolean,
  ) {
    super();
  }

  begin(): void {
    for (const tr of this.all) tr.begin();
  }

  get done(): boolean {
    return this.all.every((tr) => tr.done);
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    for (const tr of this.all) tr.run(state, effects);
  }

  blend(from: Color, to: Color, led: number): Color {
    return this.reversed
      ? this.all.reduce((c, tr) => tr.blend(from, c, led), to)
      : this.all.reduce((c, tr) => tr.blend(c, to, led), from);
  }

  bind(from: Kind, to: Kind): Bound {
    let kind = this.reversed ? to : from;
    const parts = this.all.map((tr) => {
      const part = this.reversed ? tr.bind(from, kind) : tr.bind(kind, to);
      kind = part.kind;
      return part;
    });
    return {
      kind,
      blend: this.reversed
        ? (a, b, led) => parts.reduce((c, part) => part.blend(a, c, led), b)
        : (a, b, led) => parts.reduce((c, part) => part.blend(c, b, led), a),
    };
  }

  getChildren(): StyleTemplate[] {
    return this.all;
  }
}

const all = (args: Args, name: string) => args.map((_, i) => transitionArg(args, i, name));

const join: Factory = (a) => new Join(all(a, 'TrJoin'), false);

const joinR: Factory = (a) => new Join(all(a, 'TrJoinR'), true);

/** Runs one of several, chosen each time it begins. */
class Choose extends Transition {
  private starting = false;
  private chosen: Transition | null = null;

  constructor(
    private readonly options: Transition[],
    private readonly pick: () => number,
    private readonly selector?: StyleTemplate,
  ) {
    super();
    if (options.length === 0) throw new Error('No transitions to choose from');
  }

  begin(): void {
    this.starting = true;
  }

  get done(): boolean {
    return !this.starting && (this.chosen?.done ?? true);
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.selector?.run(state, effects);
    if (this.starting) {
      this.starting = false;
      const count = this.options.length;
      this.chosen = this.options[((this.pick() % count) + count) % count];
      this.chosen.begin();
    }
    this.chosen?.run(state, effects);
  }

  blend(from: Color, to: Color, led: number): Color {
    return this.chosen ? this.chosen.blend(from, to, led) : to;
  }

  /** ProffieOS's TransitionInterface works on RGBA, whatever the options use. */
  bind(from: Kind, to: Kind): Bound {
    const options = new Map(this.options.map((tr) => [tr, tr.bind(ANY_KIND, ANY_KIND)]));
    return {
      kind: ANY_KIND,
      blend: (a, b, led) => {
        const [x, y] = [convert(a, from, ANY_KIND), convert(b, to, ANY_KIND)];
        const option = this.chosen && options.get(this.chosen);
        return option ? convert(option.blend(x, y, led), option.kind, ANY_KIND) : y;
      },
    };
  }

  getChildren(): StyleTemplate[] {
    return this.selector ? [this.selector, ...this.options] : this.options;
  }
}

const select: Factory = (a) => {
  const selector = need(a, 0, 'TrSelect');
  return new Choose(all(a.slice(1), 'TrSelect'), () => selector.getInteger(0), selector);
};
const randomTr: Factory = (a) => new Choose(all(a, 'TrRandom'), () => random(a.length));
const sequence: Factory = (a) => {
  let next = -1;
  return new Choose(all(a, 'TrSequence'), () => ++next);
};

/** TrLoopN<N, Tr> plays N extra times; TrLoop<Tr> never ends. */
class Loop extends Transition {
  private left = 0;

  constructor(private readonly tr: Transition, private readonly times: StyleTemplate | null) {
    super();
  }

  begin(): void {
    this.tr.begin();
    this.left = -1;
  }

  get done(): boolean {
    return this.times !== null && this.left === 0;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.times?.run(state, effects);
    if (this.left < 0) this.left = (this.times?.getInteger(0) ?? 1) + 1;
    if (this.tr.done && this.left > 0) {
      if (this.left > 1) this.tr.begin();
      if (this.times) this.left--;
    }
    this.tr.run(state, effects);
  }

  blend(from: Color, to: Color, led: number): Color {
    return this.tr.blend(from, to, led);
  }

  bind(from: Kind, to: Kind): Bound {
    return this.tr.bind(from, to);
  }

  getChildren(): StyleTemplate[] {
    return this.times ? [this.times, this.tr] : [this.tr];
  }
}

/** TrLoopUntil<Pulse, Loop, Out> */
class LoopUntil extends Transition {
  private pulsed = false;

  constructor(
    private readonly pulse: StyleTemplate,
    private readonly loop: Transition,
    private readonly out: Transition,
  ) {
    super();
  }

  begin(): void {
    this.loop.begin();
    this.pulsed = false;
  }

  get done(): boolean {
    return this.pulsed && this.out.done;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.pulse.run(state, effects);
    if (this.loop.done) this.loop.begin();
    this.loop.run(state, effects);
    if (!this.pulsed && this.pulse.getInteger(0)) {
      this.out.begin();
      this.pulsed = true;
    }
    if (this.pulsed) this.out.run(state, effects);
  }

  blend(from: Color, to: Color, led: number): Color {
    const looping = this.loop.blend(from, from, led);
    return this.pulsed ? this.out.blend(looping, to, led) : looping;
  }

  getChildren(): StyleTemplate[] {
    return [this.pulse, this.loop, this.out];
  }
}

const loopUntil: Factory = (a) =>
  new LoopUntil(need(a, 0, 'TrLoopUntil'), transitionArg(a, 1, 'TrLoopUntil'), transitionArg(a, 2, 'TrLoopUntil'));

/** TrExtend<Ms, Tr> holds the end color for Ms after Tr. */
class Extend extends Transition {
  private holding = false;
  private readonly hold: Transition;

  constructor(ms: StyleTemplate, private readonly tr: Transition) {
    super();
    this.hold = new TimedTransition(ms, [], () => (_from, to) => to);
  }

  begin(): void {
    this.tr.begin();
    this.holding = false;
  }

  get done(): boolean {
    return this.holding && this.hold.done;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.tr.run(state, effects);
    if (!this.holding && this.tr.done) {
      this.holding = true;
      this.hold.begin();
    }
    if (this.holding) this.hold.run(state, effects);
  }

  blend(from: Color, to: Color, led: number): Color {
    return this.tr.blend(from, to, led);
  }

  bind(from: Kind, to: Kind): Bound {
    return this.tr.bind(from, to);
  }

  getChildren(): StyleTemplate[] {
    return [this.hold, this.tr];
  }
}

/** TrDoEffect<Tr, …> also raises an effect on the saber; here only Tr shows. */
const doEffect: Factory = (a) => transitionArg(a, 0, 'TrDoEffect');

// ─── Shorthands made of the above ───

const wipeSparkTip: Factory = ([paint, ms, size]) =>
  join([wipe([ms]), spark([paint, size ?? constant(400), ms, constant(0)])]);
const wipeInSparkTip: Factory = ([paint, ms, size]) =>
  join([wipeIn([ms]), spark([paint, size ?? constant(400), ms, constant(PROFFIE_MAX)])]);

const times = (ms: StyleTemplate, factor: number) => constant(ms.getInteger(0) * factor);
const centerWipeSpark: Factory = (a) => {
  const [paint, ms, pos] = [need(a, 0, 'TrCenterWipeSpark'), need(a, 1, 'TrCenterWipeSpark'), arg(a, 2, 16384)];
  return join([centerWipe([ms, pos]), wave([paint, times(ms, 4), constant(200), times(ms, 2), pos])]);
};
const centerWipeInSpark: Factory = (a) => {
  const [paint, ms, pos] = [need(a, 0, 'TrCenterWipeInSpark'), need(a, 1, 'TrCenterWipeInSpark'), arg(a, 2, 16384)];
  const from = (center: number) => wave([paint, ms, constant(200), times(ms, 2), constant(center)]);
  return join([centerWipeIn([ms, pos]), from(0), from(PROFFIE_MAX)]);
};

export const TRANSITIONS: Record<string, Factory> = {
  TrInstant: () => new InstantTransition(),
  TrFade: fadeTr, TrFadeX: fadeTr,
  TrSmoothFade: smoothFade, TrSmoothFadeX: smoothFade,
  TrWipe: wipe, TrWipeX: wipe,
  TrWipeIn: wipeIn, TrWipeInX: wipeIn,
  TrCenterWipe: centerWipe, TrCenterWipeX: centerWipe,
  TrCenterWipeIn: centerWipeIn, TrCenterWipeInX: centerWipeIn,
  TrDelay: delay, TrDelayX: delay,
  TrBoing: boing, TrBoingX: boing,
  TrBlink: blink, TrBlinkX: blink,
  TrColorCycle: colorCycle, TrColorCycleX: colorCycle,
  TrWaveX: wave, TrSparkX: spark,
  TrConcat: concat, TrJoin: join, TrJoinR: joinR,
  TrSelect: select, TrSelectX: select,
  TrRandom: randomTr, TrRandomX: randomTr, TrSequence: sequence,
  TrLoop: (a) => new Loop(transitionArg(a, 0, 'TrLoop'), null),
  TrLoopN: (a) => new Loop(transitionArg(a, 1, 'TrLoopN'), a[0]),
  TrLoopNX: (a) => new Loop(transitionArg(a, 1, 'TrLoopNX'), a[0]),
  TrLoopUntil: loopUntil, TrLoopUntilX: loopUntil,
  TrExtend: (a) => new Extend(need(a, 0, 'TrExtend'), transitionArg(a, 1, 'TrExtend')),
  TrExtendX: (a) => new Extend(need(a, 0, 'TrExtendX'), transitionArg(a, 1, 'TrExtendX')),
  TrDoEffect: doEffect, TrDoEffectX: doEffect,
  TrDoEffectAlways: doEffect, TrDoEffectAlwaysX: doEffect,
  TrWipeSparkTip: wipeSparkTip, TrWipeSparkTipX: wipeSparkTip,
  TrWipeInSparkTip: wipeInSparkTip, TrWipeInSparkTipX: wipeInSparkTip,
  TrCenterWipeSpark: centerWipeSpark, TrCenterWipeSparkX: centerWipeSpark,
  TrCenterWipeInSpark: centerWipeInSpark, TrCenterWipeInSparkX: centerWipeInSpark,
  // Not in ProffieOS; older imports use them.
  TrWipeInSpark: wipeInSparkTip, TrWipeInSparkX: wipeInSparkTip,
};
