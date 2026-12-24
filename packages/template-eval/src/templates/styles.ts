// ─── Styles and layers ───
// Compositing, animated styles, and the layers that react to effects,
// lockups and ignition.
//
// ProffieOS builds many of its styles out of a few others, for example
// `Pulsing<A, B, Ms>` is B at a pulsing opacity over A. So do we.

import { BaseStyleTemplate } from '../BaseStyle.js';
import type { BladeState, Color, EffectEvent, EffectSystem, LockupType, StyleTemplate } from '../types.js';
import { BLACK, clamp, PROFFIE_MAX } from '../types.js';
import { alphaL, COLORS } from './colors.js';
import {
  ActiveTransition, arg, type Args, blendedKind, type Bound, CLEAR, CLEAR_KIND, color, constant, convert, currentEffect, effectArg, EffectDetector,
  type Factory, fade, handles, hump, int, type Kind, kindOf, mix, mixedKind, need, paint, random, SOLID, stack, Transition, withEffect, withKind,
} from './core.js';
import { FUNCTIONS } from './functions.js';
import { FireConfigTemplate, isEffectTypeTag, isFireConfig, isLockupTypeTag } from './tags.js';
import { optionalTransition, TRANSITIONS } from './transitions.js';

const MAX = PROFFIE_MAX;
const K = constant;
const { Bump, SmoothStep, Scale, BladeAngle, TwistAngle, SwingSpeed, SlowNoise, BrownNoiseF, NoisySoundLevel,
  NoisySoundLevelCompat, IsLessThan, LayerFunctions } = FUNCTIONS;
const WHITE = () => COLORS.Rgb([K(255), K(255), K(255)]);

// ─── Layers ───

export const layers: Factory = (args) => {
  if (args.length === 0) throw new Error('Layers needs a base color');
  return stack(args);
};

/** `<Base, …layer arguments>` for a layer that stands on its own as `…L`. */
const onBase = (layer: Factory): Factory => (args) =>
  layers([need(args, 0, 'Style'), layer(args.slice(1))]);

/** A layer of `args[0]` whose opacity is a function of the other arguments. */
const shown = (f: Factory): Factory => (args) => alphaL([args[0] ?? WHITE(), f(args.slice(1))]);

// ─── Animated styles ───

const stripes: Factory = (args) => {
  const [width, speed] = [need(args, 0, 'Stripes'), need(args, 1, 'Stripes')];
  const colors = args.slice(2);
  if (colors.length === 0) throw new Error('Stripes needs colors');
  // Each color is a sine bump half as wide again as its share of the cycle.
  const [spacing, bumpWidth] = [341, 512];
  const cycle = colors.length * spacing;
  let offset = 0;
  return color(args, ({ delta }) => {
    const shift = (delta * 1000 * speed.getInteger(0)) / 333 / 1024;
    offset = (((offset + shift) % cycle) + cycle) % cycle;
    const step = 50000 / Math.max(1, width.getInteger(0));
    return (led) => {
      const p = (offset + led * step) % cycle;
      const out: Color = { r: 0, g: 0, b: 0 };
      colors.forEach((c, i) => {
        for (const x of [p - i * spacing, p - i * spacing + cycle]) {
          if (x <= 0 || x >= bumpWidth) continue;
          const amount = Math.sin((x / bumpWidth) * Math.PI);
          const { r, g, b } = c.getColor(led);
          out.r = Math.min(255, out.r + r * amount);
          out.g = Math.min(255, out.g + g * amount);
          out.b = Math.min(255, out.b + b * amount);
        }
      });
      return out;
    };
  });
};

interface Fire { base: number; rand: number; cooling: number }

const fireConfig = (args: Args, i: number, base: number, rand: number, cooling: number): Fire => {
  const given = args[i];
  return isFireConfig(given) ? given : { base, rand, cooling };
};

/**
 * Heat enters at the hilt and drifts to the tip while it cools. Heat 0 is
 * black, 256 the first color, 512 the second, 768 and up white.
 */
function fire(c1: StyleTemplate, c2: StyleTemplate, delay: number, speed: number,
  configs: { normal: Fire; clash: Fire; lockup: Fire; off: Fire }): StyleTemplate {
  const clash = new EffectDetector('EFFECT_CLASH');
  const [black, white]: Color[] = [{ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }];
  let heat: number[] = [];
  let [last, onSince] = [0, Infinity];
  let clashed = false;
  return color([c1, c2], ({ state, effects, n, now }) => {
    if (heat.length !== n + speed + 3) heat = new Array(n + speed + 3).fill(0);
    if (!state.isOn) onSince = Infinity;
    else if (onSince === Infinity) onSince = now;
    if (clash.detect(state, effects)) clashed = true;
    // The saber moves the heat along at most every 10 ms.
    if (now - last > 50) last = now - 10;
    for (; now - last >= 10; last += 10) {
      const config = clashed ? configs.clash
        : now - onSince < delay || !state.isOn ? configs.off
          : effects.lockupType === 'LOCKUP_NONE' ? configs.normal : configs.lockup;
      clashed = false;
      for (let i = 0; i < speed; i++) heat[n + i] = config.base + random(random(random(config.rand)));
      for (let i = 0; i < n; i++) {
        const x = Math.floor(((heat[i + speed - 1] * 3) + (heat[i + speed] * 10) + (heat[i + speed + 1] * 3)) / 16);
        heat[i] = Math.max(0, x - random(config.cooling));
      }
    }
    return (led) => {
      const h = (heat[n - 1 - led] ?? 0) / 256;
      if (h < 1) return mix(black, c1.getColor(led), h);
      if (h < 2) return mix(c1.getColor(led), c2.getColor(led), h - 1);
      return mix(c2.getColor(led), white, h - 2);
    };
  });
}

/** StyleFire<C1, C2, Delay, Speed, Normal, Clash, Lockup, Off> */
const styleFire: Factory = (args) => {
  const normal = fireConfig(args, 4, 0, 2000, 5);
  return fire(need(args, 0, 'StyleFire'), need(args, 1, 'StyleFire'), int(args, 2, 0), Math.max(1, int(args, 3, 2)), {
    normal,
    clash: fireConfig(args, 5, 3000, 0, 0),
    lockup: fireConfig(args, 6, 0, 5000, 10),
    off: fireConfig(args, 7, 0, 0, normal.cooling),
  });
};

const staticFire: Factory = (args) => {
  const always = { base: int(args, 4, 0), rand: int(args, 5, 2000), cooling: int(args, 6, 5) };
  return fire(need(args, 0, 'StaticFire'), need(args, 1, 'StaticFire'), int(args, 2, 0), Math.max(1, int(args, 3, 2)),
    { normal: always, clash: always, lockup: always, off: always });
};

// ─── Clashes ───

/** SimpleClashL<Color, Ms, Effect, StabShape> */
const simpleClash: Factory = (args) => {
  const base = args[0] ?? WHITE();
  const ms = int(args, 1, 40);
  const type = effectArg(args, 2, 'EFFECT_CLASH');
  const stabShape = args[3] ?? SmoothStep([K(16384), K(24000)]);
  const detector = new EffectDetector(type);
  let [since, active, stab] = [0, false, false];
  return withKind(color([base, stabShape], ({ state, effects, now }) => {
    if (active && now - since > ms) active = false;
    const event = detector.detect(state, effects);
    if (event) [since, active, stab] = [event.startTimeMs, true, type === 'EFFECT_CLASH' && event.type === 'EFFECT_STAB'];
    if (!active) return () => CLEAR;
    return (led) => (stab ? fade(base.getColor(led), stabShape.getInteger(led) / MAX) : base.getColor(led));
  }), { overdrive: true, form: kindOf(base).form === 'multiplied' ? 'multiplied' : 'plain' });
};

/** LocalizedClashL<Color, Ms, WidthPercent, Effect> */
const localizedClash: Factory = (args) => {
  const base = args[0] ?? WHITE();
  const [ms, percent] = [int(args, 1, 40), Math.max(1, int(args, 2, 50))];
  const detector = new EffectDetector(effectArg(args, 3, 'EFFECT_CLASH'));
  let [since, active, center] = [0, false, 0];
  return color([base], ({ state, effects, now, n }) => {
    if (active && now - since > ms) active = false;
    const event = detector.detect(state, effects);
    if (event) [since, active, center] = [event.startTimeMs, true, event.location / MAX];
    if (!active) return () => CLEAR;
    return (led) => fade(base.getColor(led), hump((Math.abs(led / n - center) * 6400) / percent));
  });
};

// ─── Lockups ───

const lockupType = (args: Args, i: number): LockupType => {
  const tag = args[i];
  return isLockupTypeTag(tag) ? tag.getTag() : 'LOCKUP_NORMAL';
};

/** Three bumps that jump around, for a lightning block without a shape. */
const lightningShape = () => {
  const noise = (speed: number) => SlowNoise([K(speed)]);
  const range = (f: StyleTemplate, a: number, b: number) => Scale([f, K(a), K(b)]);
  return LayerFunctions([
    Bump([range(noise(2000), 3000, 16000), range(BrownNoiseF([K(10)]), 14000, 8000)]),
    Bump([range(noise(2300), 26000, 8000), range(NoisySoundLevel([]), 5000, 10000)]),
    Bump([range(noise(2300), 20000, 30000),
      Scale([IsLessThan([noise(1500), K(8000)]), range(NoisySoundLevel([]), 5000, 0), K(0)])]),
  ]);
};

/** LockupL<Lockup, Drag, LockupShape, DragShape, LightningShape> */
const lockup: Factory = (args) => {
  const main = need(args, 0, 'LockupL');
  const drag = args[1] ?? main;
  const shape = arg(args, 2, MAX);
  const dragShape = args[3] ?? SmoothStep([K(28671), K(4096)]);
  const lightning = args[4] ?? lightningShape();
  const others = handles();
  return withKind(color([...new Set([main, drag, shape, dragShape, lightning])], ({ effects }) => {
    const type = effects.lockupType;
    if (type === 'LOCKUP_NONE' || others.has(type)) return () => CLEAR;
    const isDrag = type === 'LOCKUP_DRAG' || type === 'LOCKUP_MELT';
    const alpha = isDrag ? dragShape : type === 'LOCKUP_LIGHTNING_BLOCK' ? lightning : shape;
    return (led) => fade((isDrag ? drag : main).getColor(led), alpha.getInteger(led) / MAX);
  }), blendedKind([main, drag], kindOf(main).form === 'multiplied' ? 'multiplied' : 'plain'));
};

/** LockupTrL<Color, Begin, End, LockupType, Condition> */
class LockupTr extends BaseStyleTemplate {
  private phase: 'idle' | 'held' | 'skipped' = 'idle';

  constructor(
    private readonly base: StyleTemplate,
    private readonly beginTr: ActiveTransition,
    private readonly endTr: ActiveTransition,
    private readonly type: LockupType,
    private readonly condition: StyleTemplate,
  ) {
    super();
    if (type !== 'LOCKUP_NORMAL') handles(type);
    withKind(this, blendedKind(this.getChildren(), 'multiplied'));
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.base.run(state, effects);
    this.condition.run(state, effects);
    const held = effects.lockupType === this.type;
    if (this.phase === 'idle' && held) {
      this.phase = this.condition.getInteger(0) ? 'held' : 'skipped';
      if (this.phase === 'held') this.beginTr.begin();
    } else if (this.phase !== 'idle' && !held) {
      if (this.phase === 'held') this.endTr.begin();
      this.phase = 'idle';
    }
    this.beginTr.run(state, effects);
    this.endTr.run(state, effects);
  }

  getColor(led: number): Color {
    const held = this.phase === 'held';
    if (!this.beginTr.active && !this.endTr.active) return held ? this.base.getColor(led) : CLEAR;
    const c = this.base.getColor(led);
    return held
      ? this.beginTr.blend(this.endTr.blend(c, CLEAR, led), c, led)
      : this.endTr.blend(this.beginTr.blend(CLEAR, c, led), CLEAR, led);
  }

  getChildren(): StyleTemplate[] {
    return [this.base, this.beginTr.transition, this.endTr.transition, this.condition];
  }
}

const lockupTr: Factory = (given) => {
  // Older KyberStation exports had a third transition before the type.
  const args = given[3] instanceof Transition ? [given[0], given[1], given[3], given[4]] : given;
  return new LockupTr(
    need(args, 0, 'LockupTrL'),
    new ActiveTransition(optionalTransition(args, 1, 'LockupTrL')),
    new ActiveTransition(optionalTransition(args, 2, 'LockupTrL')),
    lockupType(args, 3),
    arg(args, 4, 1),
  );
};

// ─── Transitions set off by something ───

/** Plays a transition over the blade each time `start` returns an event. */
class Triggered extends BaseStyleTemplate {
  private readonly runs: { tr: ActiveTransition; bound: Bound; event: EffectEvent | null }[];
  private readonly kind: Kind;
  private next = 0;

  constructor(
    transitions: Transition[],
    private readonly start: (state: BladeState, effects: EffectSystem) => EffectEvent | boolean | null,
    private readonly source: StyleTemplate[] = [],
  ) {
    super();
    this.runs = transitions.map((tr) => ({
      tr: new ActiveTransition(tr), bound: tr.bind(CLEAR_KIND, CLEAR_KIND), event: null,
    }));
    this.kind = { overdrive: this.runs.some((r) => r.bound.kind.overdrive), form: 'multiplied' };
    withKind(this, this.kind);
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    for (const s of this.source) s.run(state, effects);
    const event = this.start(state, effects);
    if (event) {
      const slot = this.runs[this.next];
      slot.event = typeof event === 'object' ? event : currentEffect();
      slot.tr.begin();
      this.next = (this.next + 1) % this.runs.length;
    }
    for (const slot of this.runs) withEffect(slot.event, () => slot.tr.run(state, effects));
  }

  getColor(led: number): Color {
    let c = CLEAR;
    for (let i = 0; i < this.runs.length; i++) {
      const { tr, bound } = this.runs[(this.next + i) % this.runs.length];
      if (tr.active) c = paint(c, bound.blend(CLEAR, CLEAR, led));
    }
    return c;
  }

  getChildren(): StyleTemplate[] {
    return [...this.source, ...this.runs.map((r) => r.tr.transition)];
  }
}

/** TransitionEffectL<Transition, Effect> */
const transitionEffect: Factory = (given) => {
  // Before ProffieOS 7: <Color, In, Out, Effect>
  const args = given[0] instanceof Transition || given.length < 3 ? given
    : [TRANSITIONS.TrConcat([given[1], given[0], given[2]]), given[3]];
  const detector = new EffectDetector(effectArg(args, 1, 'EFFECT_CLASH'));
  return new Triggered([optionalTransition(args, 0, 'TransitionEffectL')], (s, e) => detector.detect(s, e));
};

/** MultiTransitionEffectL. `evaluate.ts` passes <Effect, a transition per copy...>. */
const multiTransitionEffect: Factory = ([effect, ...copies]) =>
  multiEffect(() => copies.shift()!, copies.length, effect);

/** `<Base, Color, In, Out, Effect>` */
const betweenTransitions = (layer: Factory): Factory => (args) => layers([
  need(args, 0, 'TransitionEffect'),
  layer([TRANSITIONS.TrConcat([need(args, 2, 'TransitionEffect'), args[1], need(args, 3, 'TransitionEffect')]), args[4]]),
]);

/** Several at once: a new blast doesn't cut off the last one. */
const multiEffect = (make: () => StyleTemplate, count: number, effect: StyleTemplate | undefined): StyleTemplate => {
  const type = isEffectTypeTag(effect) ? effect.getTag() : 'EFFECT_BLAST';
  const detector = new EffectDetector(type);
  const transitions = Array.from({ length: count }, make).map((tr) => optionalTransition([tr], 0, 'MultiTransitionEffectL'));
  return new Triggered(transitions, (s, e) => detector.detect(s, e));
};

/** TransitionPulseL<Transition, Pulse> */
const transitionPulse: Factory = (args) => {
  const pulse = need(args, 1, 'TransitionPulseL');
  return new Triggered([optionalTransition(args, 0, 'TransitionPulseL')], () => pulse.getInteger(0) !== 0, [pulse]);
};

/** A transition that starts over for as long as `condition` holds. */
const loopWhile = (tr: Transition, condition: StyleTemplate): StyleTemplate => {
  const active = new ActiveTransition(tr);
  return new Triggered([active.transition], () => tr.done && condition.getInteger(0) !== 0, [condition]);
};

const transitionLoop: Factory = (args) => loopWhile(optionalTransition(args, 0, 'TransitionLoopL'), K(1));

// ─── Ignition ───

/**
 * InOutTrL<Out, In, OffColor>: how the blade comes on and goes out.
 *
 * It shows nothing until `live` is set. For the older ignition styles the
 * engine draws a mask of its own (`TemplateEvalBridge.delegatesIgnitionMask`);
 * for the ones that exist only as ProffieOS code, this runs that code.
 *
 * Whoever renders the style calls `switchTo()`, so a style that is swapped
 * while the blade is on doesn't ignite again. Inside an IgnitionDelay that is
 * `DelayedTemplate`.
 */
export class InOutTrLTemplate extends BaseStyleTemplate {
  live = false;
  private on = false;
  private readonly out: ActiveTransition;
  private readonly in: ActiveTransition;
  private readonly offColor: StyleTemplate | null;
  /** The one that may still be running from before, then the current one. */
  private readonly whenOn: [Bound, Bound];
  private readonly whenOff: [Bound, Bound];
  private readonly kind: Kind;

  constructor(private readonly args: Args) {
    super();
    const [out, back] = [0, 1].map((i) =>
      optionalTransition(args[i] instanceof Transition ? args : [], i, 'InOutTrL'));
    this.out = new ActiveTransition(out);
    this.in = new ActiveTransition(back);
    this.offColor = args[2] ?? null;
    const off = this.offColor ? kindOf(this.offColor) : SOLID;
    const goingOut = this.in.bind(CLEAR_KIND, off);
    const goingIn = this.out.bind(off, CLEAR_KIND);
    this.whenOn = [goingOut, this.out.bind(goingOut.kind, CLEAR_KIND)];
    this.whenOff = [goingIn, this.in.bind(goingIn.kind, off)];
    this.kind = mixedKind(this.whenOn[1].kind, this.whenOff[1].kind);
    withKind(this, this.kind);
  }

  /** The blade was switched on or off just now. */
  switchTo(on: boolean): void {
    this.on = on;
    if (this.live) (on ? this.out : this.in).begin();
  }

  /** The blade is on or off and has been for a while. */
  settle(on: boolean): void {
    this.on = on;
    this.out.active = false;
    this.in.active = false;
  }

  /** An ignition or retraction is under way. */
  get running(): boolean {
    return this.out.active || this.in.active;
  }

  run(state: BladeState, effects: EffectSystem): void {
    if (!this.live) return;
    super.run(state, effects);
    this.offColor?.run(state, effects);
    this.out.run(state, effects);
    this.in.run(state, effects);
  }

  getColor(led: number): Color {
    if (!this.live) return CLEAR;
    const off = this.offColor?.getColor(led) ?? BLACK;
    if (!this.running) return this.on ? CLEAR : off;
    const [before, now] = this.on ? this.whenOn : this.whenOff;
    const [start, end] = this.on ? [CLEAR, off] : [off, CLEAR];
    return convert(now.blend(before.blend(start, end, led), start, led), now.kind, this.kind);
  }

  getChildren(): StyleTemplate[] {
    return this.args;
  }
}

const inOutHelper: Factory = (args) =>
  alphaL([args[1] ?? COLORS.Rgb([]), FUNCTIONS.InOutHelperF([need(args, 0, 'InOutHelperL')])]);

/** `<Base, OutMs, InMs, OffColor>` */
const inOutHelperMs: Factory = (args) =>
  layers([need(args, 0, 'InOutHelper'), inOutHelper([FUNCTIONS.InOutFunc([arg(args, 1, 300), arg(args, 2, 800)]), args[3]])]);

/** InOutSparkTip<Base, OutMs, InMs, Tip, OffColor>: a bright growing end. */
const inOutSparkTipX: Factory = (args) => {
  const [base, extension, tip, off] = [need(args, 0, 'InOutSparkTipX'), need(args, 1, 'InOutSparkTipX'),
    args[2] ?? WHITE(), args[3] ?? COLORS.Rgb([])];
  return color([base, extension, tip, off], ({ state, n }) => {
    const out = (extension.getInteger(0) / MAX) * (n + 4);
    return (led) => {
      const c = state.isOn
        ? mix(tip.getColor(led), base.getColor(led), clamp(out - 4 - led, 0, 1))
        : base.getColor(led);
      return mix(off.getColor(led), c, clamp(out - led, 0, 1));
    };
  });
};
const inOutSparkTip: Factory = (args) => inOutSparkTipX([need(args, 0, 'InOutSparkTip'),
  FUNCTIONS.InOutFunc([arg(args, 1, 300), arg(args, 2, 800)]), args[3], args[4]]);

/** Every InOutTrL in a style. */
function inOutsOf(node: StyleTemplate): InOutTrLTemplate[] {
  return node instanceof InOutTrLTemplate ? [node] : node.getChildren().flatMap(inOutsOf);
}

/** Delays what `base` sees of the blade turning on (or off), its InOutTrL included. */
export class DelayedTemplate extends BaseStyleTemplate {
  private since = -Infinity;
  private was = false;
  private seen = false;
  private readonly inOuts: InOutTrLTemplate[];

  constructor(private readonly ms: StyleTemplate, private readonly base: StyleTemplate, private readonly turningOn: boolean) {
    super();
    this.inOuts = inOutsOf(base);
  }

  /** The blade is on or off and has been for a while. */
  settle(on: boolean): void {
    this.was = on;
    this.seen = on;
    this.since = -Infinity;
    for (const layer of this.inOuts) layer.settle(on);
  }

  /** The blade went on or off, and `base` doesn't know yet. */
  get waiting(): boolean {
    return this.was !== this.seen;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.ms.run(state, effects);
    if (state.isOn !== this.was) [this.was, this.since] = [state.isOn, state.timeMs];
    if (state.isOn !== this.seen && (state.isOn !== this.turningOn || state.timeMs - this.since > this.ms.getInteger(0))) {
      this.seen = state.isOn;
      for (const layer of this.inOuts) layer.switchTo(state.isOn);
    }
    this.base.run({ ...state, isOn: this.seen }, effects);
  }

  getColor(led: number): Color {
    return this.base.getColor(led);
  }

  getChildren(): StyleTemplate[] {
    return [this.ms, this.base];
  }
}
const delayed = (turningOn: boolean): Factory => (args) =>
  new DelayedTemplate(need(args, 0, 'IgnitionDelay'), need(args, 1, 'IgnitionDelay'), turningOn);

// ─── Ready-made layers ───

const simpleClashOn = onBase(simpleClash);
const lockupOn = onBase(lockup);
const audioFlickerL = shown(NoisySoundLevelCompat);
const audioFlicker = onBase(audioFlickerL);
const blastL = shown(FUNCTIONS.BlastF);
const blinkingL = shown(FUNCTIONS.BlinkingF);
const pulsingL = shown(FUNCTIONS.PulsingF);
const strobeL: Factory = (a) => alphaL([a[0] ?? WHITE(), FUNCTIONS.StrobeF([arg(a, 1, 15), arg(a, 2, 1)])]);
const onSparkL = shown(FUNCTIONS.OnSparkF);
const sparkleL = shown(FUNCTIONS.SparkleF);
const randomL = shown(FUNCTIONS.RandomF);
const randomPerLedL = shown(FUNCTIONS.RandomPerLEDF);
const humpL = shown(FUNCTIONS.HumpFlickerF);
const brownNoiseL = shown(BrownNoiseF);
const blastFadeoutL = shown(FUNCTIONS.BlastFadeoutF);
const originalBlastL = shown(FUNCTIONS.OriginalBlastF);

const sequenceL = shown(FUNCTIONS.SequenceF);
/** Sequence<Lit, Unlit, …> puts the first color on top. */
const sequence: Factory = ([lit, unlit, ...rest]) => layers([unlit, sequenceL([lit, ...rest])]);

/** RandomBlink<Millihz, Color1, Color2> */
const randomBlinkL: Factory = (a) => alphaL([a[1] ?? WHITE(), FUNCTIONS.RandomBlinkF([need(a, 0, 'RandomBlinkL')])]);
const randomBlink: Factory = (a) => layers([a[2] ?? COLORS.Rgb([]), randomBlinkL(a)]);

/** The older styles take a grade in 1/256 of the newer ones. */
const brownNoiseFlicker: Factory = (a) =>
  layers([need(a, 0, 'BrownNoiseFlicker'), brownNoiseL([a[1], K(int(a, 2, 50) * 128)])]);

// ─── Layers that follow how the saber is held ───
// Fett263's Responsive styles: the hit moves with the blade angle, and the
// size with swing speed or twist.

const byAngle = (low: StyleTemplate, high: StyleTemplate) => Scale([BladeAngle([]), low, high]);
const byTwist = (a: StyleTemplate, b: StyleTemplate) => Scale([TwistAngle([]), a, b]);
const defaultTop = () => Scale([BladeAngle([K(0), K(16000)]), K(4000), K(26000)]);
const hitSpot = (args: Args, top: number, size: StyleTemplate) =>
  Bump([byAngle(args[top] ?? defaultTop(), arg(args, top + 1, 6000)), size]);

const heldLockup = (args: Args, shape: StyleTemplate, begin: Transition, end: Transition,
  type: LockupType, condition: StyleTemplate) =>
  new LockupTr(alphaL([need(args, 0, 'Responsive lockup'), shape]), new ActiveTransition(begin), new ActiveTransition(end), type, condition);
const tr = (args: Args, i: number, name: string, ms: number) =>
  optionalTransition([args[i] ?? TRANSITIONS[name]([K(ms)])], 0, 'Responsive layer');

const responsiveLockup: Factory = (a) => heldLockup(a,
  hitSpot(a, 3, a[5] ?? Scale([SwingSpeed([K(100)]), K(9000), K(14000)])),
  tr(a, 1, 'TrInstant', 0), tr(a, 2, 'TrInstant', 0), 'LOCKUP_NORMAL', arg(a, 6, 1));

const tipShape = (a: Args, first: number, size1: number, size2: number, where: number, by = byTwist) =>
  SmoothStep([arg(a, first + 2, where), by(arg(a, first, size1), arg(a, first + 1, size2))]);

const responsiveDrag: Factory = (a) => heldLockup(a, tipShape(a, 3, 2000, 10000, 32000),
  tr(a, 1, 'TrInstant', 0), tr(a, 2, 'TrInstant', 0), 'LOCKUP_DRAG', arg(a, 6, 1));
const responsiveMelt: Factory = (a) => heldLockup(
  [a[0] ?? COLORS.Mix([TwistAngle([]), COLORS.Rgb([K(255), K(14), K(0)]), COLORS.Rgb([K(255)])])],
  tipShape(a, 3, 4000, 10000, 30000),
  tr(a, 1, 'TrWipeIn', 600), tr(a, 2, 'TrWipe', 600), 'LOCKUP_MELT', arg(a, 6, 1));
const responsiveLightningShape = () => {
  const noise = (speed: number) => SlowNoise([K(speed)]);
  const tilt = (a: number, b: number) => Scale([BladeAngle([K(24000), K(MAX)]), K(a), K(b)]);
  const twist = (a: number, b: number) => byTwist(K(a), K(b));
  return LayerFunctions([
    Bump([Scale([SlowNoise([tilt(2100, 1000)]), tilt(3000, 10000), K(16000)]),
      Scale([BrownNoiseF([K(10)]), twist(4000, 10000), twist(9000, 14000)])]),
    Bump([Scale([noise(2200), tilt(26000, 18000), K(8000)]),
      Scale([NoisySoundLevel([]), twist(6000, 10000), twist(10000, 14000)])]),
    Bump([Scale([noise(2300), tilt(20000, 16000), tilt(30000, 24000)]),
      Scale([IsLessThan([noise(2000), K(12000)]), Scale([NoisySoundLevel([]), twist(9000, 5000), K(0)]), K(0)])]),
  ]);
};
const responsiveLightning: Factory = (a) => heldLockup(a, responsiveLightningShape(),
  tr(a, 1, 'TrInstant', 0), tr(a, 2, 'TrInstant', 0), 'LOCKUP_LIGHTNING_BLOCK', arg(a, 3, 1));

const onEffect = (type: 'EFFECT_CLASH' | 'EFFECT_STAB', args: Args, shape: StyleTemplate, begin: Transition, end: Transition) => {
  const detector = new EffectDetector(type);
  const between = TRANSITIONS.TrConcat([begin, alphaL([need(args, 0, 'Responsive layer'), shape]), end]) as Transition;
  return new Triggered([between], (s, e) => detector.detect(s, e));
};
const responsiveClash: Factory = (a) => onEffect('EFFECT_CLASH', a, hitSpot(a, 3, arg(a, 5, 10000)),
  tr(a, 1, 'TrInstant', 0), tr(a, 2, 'TrFade', 200));
const responsiveStab: Factory = (a) => onEffect('EFFECT_STAB', a, tipShape(a, 3, 14000, 8000, 32000, byAngle),
  tr(a, 1, 'TrWipeIn', 600), tr(a, 2, 'TrWipe', 600));

const blastSpot = (a: Args, i: number) => byAngle(arg(a, i, 28000), arg(a, i + 1, 8000));
const responsiveBlastWave: Factory = (a) => multiEffect(
  () => TRANSITIONS.TrWaveX([need(a, 0, 'ResponsiveBlastWaveL'), arg(a, 1, 400), arg(a, 2, 100), arg(a, 3, 400), blastSpot(a, 4)]),
  3, a[6]);
const responsiveBlast: Factory = (a) => alphaL([responsiveBlastWave(a), Bump([blastSpot(a, 4), K(24000)])]);
const responsiveBlastFade: Factory = (a) => multiEffect(() => TRANSITIONS.TrConcat([
  TRANSITIONS.TrInstant([]),
  alphaL([need(a, 0, 'ResponsiveBlastFadeL'), Bump([blastSpot(a, 3), arg(a, 1, 8000)])]),
  TRANSITIONS.TrFadeX([arg(a, 2, 400)]),
]), 3, a[5]);

// ─── Complete styles ───

/** The root of a style. Colors come out as whole numbers. */
const stylePtr: Factory = (args) => {
  const base = need(args, 0, 'StylePtr');
  return color([base], () => (led) => {
    const { r, g, b } = base.getColor(led);
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
  });
};

const finished = (style: StyleTemplate, clash: StyleTemplate, outMs: StyleTemplate, inMs: StyleTemplate) =>
  stylePtr([inOutHelperMs([simpleClashOn([style, clash]), outMs, inMs])]);

/** StyleNormalPtr<Base, Clash, OutMs, InMs, LockupFlicker, Blast> */
const styleNormal: Factory = (a) => {
  const base = need(a, 0, 'StyleNormalPtr');
  const blasted = layers([base, blastL([a[5] ?? WHITE()])]);
  return finished(lockupOn([blasted, audioFlicker([base, a[4] ?? WHITE()])]), a[1] ?? WHITE(), arg(a, 2, 300), arg(a, 3, 800));
};
const styleRainbow: Factory = (a) => {
  const base = COLORS.Rainbow([]);
  return finished(lockupOn([base, audioFlicker([base, a[3] ?? WHITE()])]), a[2] ?? WHITE(), arg(a, 0, 300), arg(a, 1, 800));
};
const styleStrobe: Factory = (a) => {
  const flash = a[0] ?? WHITE();
  const at = (rate: number) => layers([COLORS.Rgb([]), strobeL([flash, K(int(a, 2, 15) * rate), K(1)])]);
  return finished(lockupOn([at(1), at(3)]), a[1] ?? WHITE(), arg(a, 3, 300), arg(a, 4, 800));
};
/** StyleFirePtr<C1, C2, BladeNum, Delay, Speed, …three numbers per state> */
const styleFirePtr: Factory = (a) => {
  const config = (i: number, d: number[]) => new FireConfigTemplate(d.map((x, k) => arg(a, i + k, x)));
  return stylePtr([styleFire([need(a, 0, 'StyleFirePtr'), need(a, 1, 'StyleFirePtr'), arg(a, 3, 0), arg(a, 4, 2),
    config(5, [0, 2000, 5]), config(8, [3000, 0, 0]), config(11, [0, 5000, 10]), config(14, [0, 0, 10])])]);
};

const same = (i: number): Factory => (args) => need(args, i, 'Style');

export const STYLES: Record<string, Factory> = {
  Layers: layers,
  AudioFlicker: audioFlicker, AudioFlickerL: audioFlickerL,
  Pulsing: onBase(pulsingL), PulsingX: onBase(pulsingL), PulsingL: pulsingL,
  Blinking: (a) => layers([need(a, 0, 'Blinking'), blinkingL([a[1], a[2], a[3] ?? K(500)])]),
  BlinkingX: onBase(blinkingL), BlinkingL: blinkingL,
  Strobe: onBase(strobeL), StrobeX: onBase(strobeL), StrobeL: strobeL,
  OnSpark: onBase(onSparkL), OnSparkX: onBase(onSparkL), OnSparkL: onSparkL,
  Sparkle: onBase(sparkleL), SparkleL: sparkleL,
  RandomFlicker: onBase(randomL), RandomFlickerL: randomL, RandomL: randomL,
  RandomPerLEDFlicker: onBase(randomPerLedL), RandomPerLEDFlickerL: randomPerLedL,
  RandomBlink: randomBlink, RandomBlinkX: randomBlink, RandomBlinkL: randomBlinkL,
  HumpFlicker: onBase(humpL), HumpFlickerL: humpL,
  BrownNoiseFlicker: brownNoiseFlicker, BrownNoiseFlickerL: brownNoiseL,
  Sequence: sequence, SequenceX: sequence, SequenceL: sequenceL,
  Stripes: stripes, StripesX: stripes, HardStripes: stripes,
  StyleFire: styleFire, StaticFire: staticFire, StaticFireL: staticFire, StaticFireX: staticFire,

  SimpleClash: simpleClashOn, SimpleClashL: simpleClash,
  LocalizedClash: onBase(localizedClash), LocalizedClashL: localizedClash,
  Blast: onBase(blastL), BlastL: blastL,
  BlastFadeout: onBase(blastFadeoutL), BlastFadeoutL: blastFadeoutL,
  OriginalBlast: onBase(originalBlastL), OriginalBlastL: originalBlastL,
  Lockup: lockupOn, LockupL: lockup,
  LockupTr: onBase(lockupTr), LockupTrL: lockupTr,

  TransitionEffect: betweenTransitions(transitionEffect),
  TransitionEffectL: transitionEffect, TransitionEffectLX: transitionEffect,
  MultiTransitionEffectL: multiTransitionEffect,
  TransitionPulseL: transitionPulse, TransitionPulse: transitionPulse,
  TransitionLoop: onBase(transitionLoop), TransitionLoopL: transitionLoop,
  TransitionLoopWhileL: (a) => loopWhile(optionalTransition(a, 0, 'TransitionLoopWhileL'), need(a, 1, 'TransitionLoopWhileL')),

  ResponsiveLockupL: responsiveLockup, ResponsiveDragL: responsiveDrag,
  ResponsiveMeltL: responsiveMelt, ResponsiveLightningBlockL: responsiveLightning,
  ResponsiveClashL: responsiveClash, ResponsiveStabL: responsiveStab,
  ResponsiveBlastL: responsiveBlast, ResponsiveBlastFadeoutL: responsiveBlastFade,
  ResponsiveBlastWaveL: responsiveBlastWave, ResponsiveBlastWaveLX: responsiveBlastWave,
  ResponsiveBlastFadeL: responsiveBlastFade, ResponsiveBlastFadeLX: responsiveBlastFade,

  InOutTrL: (a) => new InOutTrLTemplate(a),
  InOutTr: onBase((a) => new InOutTrLTemplate(a)),
  InOutHelperL: inOutHelper, InOutHelperX: onBase(inOutHelper), InOutHelper: inOutHelperMs,
  InOutSparkTip: inOutSparkTip, InOutSparkTipX: inOutSparkTipX,
  // Not in ProffieOS; older imports use them.
  InOutSparkTipL: inOutSparkTip, InOutSparkTipLX: inOutSparkTip,
  IgnitionDelay: delayed(true), IgnitionDelayX: delayed(true),
  RetractionDelay: delayed(false), RetractionDelayX: delayed(false),

  StylePtr: stylePtr, ChargingStylePtr: stylePtr,
  StyleNormalPtr: styleNormal, StyleNormalPtrX: styleNormal,
  StyleRainbowPtr: styleRainbow, StyleRainbowPtrX: styleRainbow,
  StyleStrobePtr: styleStrobe, StyleFirePtr: styleFirePtr,
  DisplayStyle: same(0), LengthFinder: same(0), ByteOrderStyle: same(1),
  // Not in ProffieOS: white at a set brightness.
  DimBlade: (a) => alphaL([WHITE(), need(a, 0, 'DimBlade')]),
};
