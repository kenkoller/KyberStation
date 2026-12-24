// ─── Building blocks for templates ───
// Everything a template needs that isn't specific to one: colors with
// opacity, single-value and per-LED functions, effect detection and the
// transition base class.
//
// Behavior is checked against ProffieOS itself by `scripts/preview-check`.

import { BaseStyleTemplate, IntegerLiteral } from '../BaseStyle.js';
import type {
  BladeState, Color, EffectEvent, EffectSystem, EffectType, StyleTemplate,
} from '../types.js';
import { clamp, PROFFIE_MAX } from '../types.js';
import { isEffectTypeTag } from './tags.js';

export type Args = StyleTemplate[];
export type Factory = (args: Args) => StyleTemplate;

// ─── Colors ───
// Layers are premultiplied: a half-transparent white is 128,128,128 with
// `a` 0.5. A color without `a` is opaque.

export const CLEAR: Color = { r: 0, g: 0, b: 0, a: 0 };

export function rgba(r: number, g: number, b: number, a: number): Color {
  return a >= 1 ? { r, g, b } : { r, g, b, a };
}

export function alphaOf(c: Color): number {
  return c.a ?? 1;
}

/** `t` 0 gives `a`, 1 gives `b`. */
export function mix(a: Color, b: Color, t: number): Color {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const u = 1 - t;
  return rgba(a.r * u + b.r * t, a.g * u + b.g * t, a.b * u + b.b * t, alphaOf(a) * u + alphaOf(b) * t);
}

export function fade(c: Color, t: number): Color {
  if (t >= 1) return c;
  if (t <= 0) return CLEAR;
  return { r: c.r * t, g: c.g * t, b: c.b * t, a: alphaOf(c) * t };
}

/** `over` painted on top of `base`. */
export function paint(base: Color, over: Color): Color {
  const a = alphaOf(over);
  if (a <= 0) return base;
  if (a >= 1) return over;
  const u = 1 - a;
  return rgba(base.r * u + over.r, base.g * u + over.g, base.b * u + over.b, alphaOf(base) * u + a);
}

// ─── Overdrive ───
// ProffieOS (7.12 and current master) has a quirk that shows on the blade. A
// half-transparent layer whose color is already multiplied by its opacity gets
// multiplied once more when a layer below it can overdrive, such as
// SimpleClashL, even while no clash is showing. So a flickering LockupTrL above
// a SimpleClashL darkens the blade a little. This tracks which layers do that.

export interface Kind {
  /** Can overdrive the LEDs. */
  overdrive: boolean;
  /** 'solid' has no opacity; 'multiplied' colors already include theirs. */
  form: 'solid' | 'plain' | 'multiplied';
}

export const SOLID: Kind = { overdrive: false, form: 'solid' };
const kinds = new WeakMap<StyleTemplate, Kind>();

export function kindOf(node: StyleTemplate): Kind {
  return kinds.get(node) ?? SOLID;
}

export function withKind<T extends StyleTemplate>(node: T, kind: Kind): T {
  if (kind.overdrive || kind.form !== 'solid') kinds.set(node, kind);
  return node;
}

/** The kind that results from blending several colors. */
export function blendedKind(parts: StyleTemplate[], form?: Kind['form']): Kind {
  const all = parts.map(kindOf);
  return {
    overdrive: all.some((k) => k.overdrive),
    form: form ?? (all.every((k) => k.form === 'solid') ? 'solid' : 'multiplied'),
  };
}

function dim(c: Color): Color {
  const a = alphaOf(c);
  return a >= 1 || a <= 0 ? c : { r: c.r * a, g: c.g * a, b: c.b * a, a };
}

/** A color as ProffieOS turns it into another kind: the same quirk. */
export function convert(c: Color, from: Kind, to: Kind): Color {
  return to.overdrive && !from.overdrive && from.form === 'multiplied' ? dim(c) : c;
}

/** The kind of `MixColors(a, b)`. */
export function mixedKind(a: Kind, b: Kind): Kind {
  return {
    overdrive: a.overdrive || b.overdrive,
    form: a.form === 'solid' && b.form === 'solid' ? 'solid' : 'multiplied',
  };
}

/** `RGBA_um_nod::Transparent()` */
export const CLEAR_KIND: Kind = { overdrive: false, form: 'plain' };
/** `RGBA`, which every other kind can turn into. */
export const ANY_KIND: Kind = { overdrive: true, form: 'multiplied' };

/** Puts layers on top of each other, first one lowest. */
export function stack(layers: StyleTemplate[]): StyleTemplate {
  const [base, ...over] = layers;
  let { overdrive, form } = kindOf(base);
  const steps = over.map((layer) => {
    const k = kindOf(layer);
    const step = {
      layer,
      dimLayer: overdrive && !k.overdrive && k.form === 'multiplied',
      dimBelow: !overdrive && k.overdrive && form === 'multiplied',
    };
    overdrive ||= k.overdrive;
    if (form !== 'solid') form = 'multiplied';
    return step;
  });
  const node = color(layers, () => (led) => {
    let c = base.getColor(led);
    for (const { layer, dimLayer, dimBelow } of steps) {
      const top = layer.getColor(led);
      c = paint(dimBelow ? dim(c) : c, dimLayer ? dim(top) : top);
    }
    return c;
  });
  return withKind(node, { overdrive, form });
}

// ─── Arguments ───

export const constant = (value: number): StyleTemplate => new IntegerLiteral(value);

/** Argument `i`, or a constant if it was left out. */
export function arg(args: Args, i: number, fallback: number): StyleTemplate {
  return args[i] ?? new IntegerLiteral(fallback);
}

/** A required argument. Missing ones make the style fall back with a message. */
export function need(args: Args, i: number, name: string): StyleTemplate {
  const found = args[i];
  if (!found) throw new Error(`${name} is missing argument ${i + 1}`);
  return found;
}

export function int(args: Args, i: number, fallback: number): number {
  return arg(args, i, fallback).getInteger(0);
}

/** The effect named by an argument; `fallback` when it isn't one. */
export function effectArg(args: Args, i: number, fallback: EffectType): EffectType {
  const tag = args[i];
  return isEffectTypeTag(tag) ? tag.getTag() : fallback;
}

// ─── Functions and colors as closures ───

export interface Frame {
  state: BladeState;
  effects: EffectSystem;
  /** Number of LEDs. */
  n: number;
  /** Milliseconds since power on. */
  now: number;
  /** Milliseconds since the previous frame. */
  delta: number;
}

/** A template that computes something per frame and answers per LED. */
export class Node<T> extends BaseStyleTemplate {
  private at: ((led: number) => T) | null = null;
  private last: number | null = null;

  constructor(
    private readonly kids: StyleTemplate[],
    private readonly frame: (f: Frame) => (led: number) => T,
  ) {
    super();
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    for (const kid of this.kids) kid.run(state, effects);
    const now = state.timeMs;
    const delta = this.last === null ? state.deltaMsF : now - this.last;
    this.at = this.frame({ state, effects, n: state.numLeds || 144, now, delta });
    this.last = now;
  }

  protected value(led: number): T | undefined {
    return this.at?.(led);
  }

  getChildren(): StyleTemplate[] {
    return this.kids;
  }
}

class FunctionNode extends Node<number> {
  getInteger(led: number): number {
    return Math.trunc(this.value(led) ?? 0);
  }
}

class ColorNode extends Node<Color> {
  getColor(led: number): Color {
    return this.value(led) ?? CLEAR;
  }
}

/** A function whose value differs per LED. */
export function perLed(kids: StyleTemplate[], frame: (f: Frame) => (led: number) => number): StyleTemplate {
  return new FunctionNode(kids, frame);
}

/** A function with one value for the whole blade. */
export function single(kids: StyleTemplate[], frame: (f: Frame) => number): StyleTemplate {
  return new FunctionNode(kids, (f) => {
    const v = frame(f);
    return () => v;
  });
}

/** A color or layer. */
export function color(kids: StyleTemplate[], frame: (f: Frame) => (led: number) => Color): StyleTemplate {
  return new ColorNode(kids, frame);
}

// ─── Blade geometry ───

/** How much of LED `led` lies between `from` and `to` (in LEDs), 0-1. */
export function overlap(from: number, to: number, led: number): number {
  return clamp(Math.min(to, led + 1) - Math.max(from, led), 0, 1);
}

/** The bell curve ProffieOS uses for blasts and bumps, 0-1. `x` runs 0-32. */
export function hump(x: number): number {
  return x >= 32 ? 0 : Math.exp(-((x / 16) ** 2));
}

/** Smooth 0-1 step for x in 0-1. */
export function smooth(x: number): number {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

// ─── Randomness and sound ───

/** A whole number from 0 up to but not including `n`. */
export function random(n: number): number {
  return Math.floor(Math.random() * n);
}

export function fract(x: number): number {
  return x - Math.floor(x);
}

let hummedAt: BladeState | null = null;
let hum = 0;

/**
 * The audio sample the saber happens to be playing this frame, as ProffieOS
 * styles read it. One value per frame, so the whole blade flickers together.
 * A lockup sound is louder than the hum.
 */
export function audioSample(state: BladeState, effects: EffectSystem): number {
  if (hummedAt !== state) {
    hummedAt = state;
    const level = effects.lockupType === 'LOCKUP_NONE' ? state.soundLevel / PROFFIE_MAX : 1;
    hum = (Math.random() * 2 - 1) * (2000 + 4000 * level);
  }
  return hum;
}

// ─── Effects ───

/** What the layers of one style share. */
interface StyleScope {
  /** Effects some layer takes care of. */
  handled: Set<string>;
  /** When the style was loaded, once it has run. */
  loadedAt: number | null;
}

const newScope = (): StyleScope => ({ handled: new Set(), loadedAt: null });
let scope = newScope();

/** When the style was loaded: its first frame, or the clock starting over. */
function loadTime(style: StyleScope, state: BladeState): number {
  if (style.loadedAt === null || state.timeMs < style.loadedAt) style.loadedAt = state.timeMs - state.deltaMsF;
  return style.loadedAt;
}

/** Runs `build` for one style, so its layers know about each other. */
export function buildStyle(build: () => StyleTemplate): StyleTemplate {
  const outer = scope;
  const mine = scope = newScope();
  try {
    const style = build();
    const run = style.run.bind(style);
    style.run = (state, effects) => {
      loadTime(mine, state);
      run(state, effects);
    };
    return style;
  } finally {
    scope = outer;
  }
}

/** Marks an effect or lockup type as handled; returns the style's full set. */
export function handles(type?: string): ReadonlySet<string> {
  if (type) scope.handled.add(type);
  return scope.handled;
}

/** The event that set off the layer now running (for EffectPosition etc.). */
let current: EffectEvent | null = null;

export function currentEffect(): EffectEvent | null {
  return current;
}

export function withEffect(event: EffectEvent | null, run: () => void): void {
  const outer = current;
  current = event;
  try {
    run();
  } finally {
    current = outer;
  }
}

/** Reports each event of one type once. */
export class EffectDetector {
  private seen: EffectEvent | null = null;
  private readonly style = scope;
  private readonly styleHandles: ReadonlySet<string>;

  constructor(private readonly type: EffectType) {
    this.styleHandles = handles(type === 'EFFECT_STAB' ? type : undefined);
  }

  /** The latest event. A stab counts as a clash unless the style has its own. */
  find(effects: EffectSystem): EffectEvent | null {
    const own = effects.getLastEffect(this.type) ?? null;
    if (this.type !== 'EFFECT_CLASH' || this.styleHandles.has('EFFECT_STAB')) return own;
    const stab = effects.getLastEffect('EFFECT_STAB') ?? null;
    return stab && (!own || stab.startTimeMs > own.startTimeMs) ? stab : own;
  }

  detect(state: BladeState, effects: EffectSystem): EffectEvent | null {
    const loadedAt = loadTime(this.style, state);
    const event = this.find(effects);
    if (!event || event === this.seen) return null;
    this.seen = event;
    // A style that was just loaded must not replay an old event. A detector
    // that first runs later, inside a transition, still finds the one that
    // started it. ProffieOS forgets events after seven seconds.
    return event.startTimeMs < loadedAt || state.timeMs - event.startTimeMs > 7000 ? null : event;
  }
}

// ─── Transitions ───
// A transition blends from one color to another over time. Its owner calls
// `begin()`, then `run()` every frame until `done`.

const OPAQUE: Color = { r: 255, g: 255, b: 255 };

/** A transition between two kinds of colors, and the kind that comes out. */
export interface Bound {
  kind: Kind;
  blend(from: Color, to: Color, led: number): Color;
}

export abstract class Transition extends BaseStyleTemplate {
  abstract begin(): void;
  abstract get done(): boolean;
  abstract blend(from: Color, to: Color, led: number): Color;

  /** `getColor()` for these kinds of colors, with every conversion on the way. */
  bind(from: Kind, to: Kind): Bound {
    const kind = mixedKind(from, to);
    return { kind, blend: (a, b, led) => this.blend(convert(a, from, kind), convert(b, to, kind), led) };
  }

  /** How much of the end color shows, 0-32768. */
  getInteger(led: number): number {
    return Math.round(alphaOf(this.blend(CLEAR, OPAQUE, led)) * PROFFIE_MAX);
  }

  /** What the transition paints by itself, such as a spark. */
  getColor(led: number): Color {
    return this.blend(CLEAR, CLEAR, led);
  }
}

/** A duration that can also bend time (BendTimePow and friends). */
export interface Bender {
  bend(x: number): number;
}

function bendOf(ms: StyleTemplate): (x: number) => number {
  const bender = ms as unknown as Partial<Bender>;
  return bender.bend ? (x) => bender.bend!(x) : (x) => x;
}

/** A transition that takes a set time. `shape` runs once per frame. */
export class TimedTransition extends Transition {
  private restart = false;
  private startedAt = 0;
  private length = 0;
  private at: (from: Color, to: Color, led: number) => Color = (_from, to) => to;
  private readonly bend: (x: number) => number;

  constructor(
    private readonly ms: StyleTemplate,
    private readonly kids: StyleTemplate[],
    /**
     * `progress` is 0-1, `elapsed` in ms, `first` on the first frame. `over`
     * comes a frame after progress reaches 1: ProffieOS waits until the time
     * has passed.
     */
    private readonly shape: (progress: number, f: Frame & { elapsed: number; first: boolean; over: boolean }) =>
      (from: Color, to: Color, led: number) => Color,
    /** For waves and sparks, which mix `from` with a color of their own. */
    private readonly paint?: StyleTemplate,
  ) {
    super();
    this.bend = bendOf(ms);
  }

  bind(from: Kind, to: Kind): Bound {
    if (!this.paint) return super.bind(from, to);
    const kind = mixedKind(from, kindOf(this.paint));
    return { kind, blend: (a, b, led) => this.blend(convert(a, from, kind), b, led) };
  }

  begin(): void {
    this.restart = true;
  }

  get done(): boolean {
    return this.length === 0;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.ms.run(state, effects);
    for (const kid of this.kids) kid.run(state, effects);
    const first = this.restart;
    if (first) {
      this.startedAt = state.timeMs;
      this.length = Math.max(0, this.ms.getInteger(0));
      this.restart = false;
    }
    const elapsed = state.timeMs - this.startedAt;
    if (elapsed > this.length) this.length = 0;
    const progress = this.length === 0 ? 1 : this.bend(elapsed / this.length);
    this.at = this.shape(progress, {
      state, effects, n: state.numLeds || 144, now: state.timeMs, delta: state.deltaMsF, elapsed, first, over: this.length === 0,
    });
  }

  blend(from: Color, to: Color, led: number): Color {
    return this.at(from, to, led);
  }

  getChildren(): StyleTemplate[] {
    return [this.ms, ...this.kids];
  }
}

/** Runs a transition only from `begin()` until it is done. */
export class ActiveTransition {
  active = false;

  constructor(readonly transition: Transition) {}

  begin(): void {
    this.transition.begin();
    this.active = true;
  }

  run(state: BladeState, effects: EffectSystem): void {
    if (!this.active) return;
    this.transition.run(state, effects);
    if (this.transition.done) this.active = false;
  }

  bind(from: Kind, to: Kind): Bound {
    const { kind, blend } = this.transition.bind(from, to);
    return { kind, blend: (a, b, led) => (this.active ? blend(a, b, led) : convert(b, to, kind)) };
  }

  blend(from: Color, to: Color, led: number): Color {
    return this.active ? this.transition.blend(from, to, led) : to;
  }
}
