// ─── Routing: sensors and events that move a slider on the saber ───
//
// A route says "this source drives that slider". Here it becomes a ProffieOS
// function (0-32768 = the slider's whole range) that `refinements.ts` and
// `ASTBuilder.ts` use where a slider at rest puts a fixed number. The preview
// runs the same code, so it moves the same way. A route the saber can't run
// is left out, with a reason; it never freezes its slider at some value.

import type { BladeConfig, RGB } from './ASTBuilder.js';
import { emitCode } from './CodeEmitter.js';
import { FULL, int, t } from './motionStyles.js';
import { quietFor } from './timers.js';
import type { StyleNode } from './types.js';

// ─── The saved form (mirrors @kyberstation/engine's modulation types) ───

export type RouteExpression =
  | { readonly kind: 'literal'; readonly value: number }
  | { readonly kind: 'var'; readonly id: string }
  | { readonly kind: 'binary'; readonly op: '+' | '-' | '*' | '/'; readonly lhs: RouteExpression; readonly rhs: RouteExpression }
  | { readonly kind: 'unary'; readonly op: '-'; readonly operand: RouteExpression }
  | { readonly kind: 'call'; readonly fn: string; readonly args: readonly RouteExpression[] };

export interface Route {
  readonly id: string;
  readonly source: string | null;
  /** Saved designs keep the typed text next to the tree. */
  readonly expression: RouteExpression | { readonly source: string; readonly ast: RouteExpression } | null;
  readonly target: string;
  readonly combinator: 'replace' | 'add' | 'multiply' | 'min' | 'max';
  /** 0-1: how much of the slider's range a full source covers. */
  readonly amount: number;
  readonly label?: string;
  readonly bypassed?: boolean;
  /** The button or gesture that fires an event source. */
  readonly triggerEvent?: string;
}

function routesOf(config: BladeConfig): readonly Route[] {
  return (config.modulation as { bindings?: readonly Route[] } | undefined)?.bindings ?? [];
}

/** Why a route can't run on the saber, in words for the person who made it. */
class CannotRoute extends Error {}

// ─── Numbers that may move ───

/**
 * `a + b × node`, in slider or expression units. `node` is a ProffieOS
 * function where 32768 means 1, always between `lo` and `hi`; null is a plain
 * number.
 */
interface Value {
  readonly node: StyleNode | null;
  readonly a: number;
  readonly b: number;
  readonly lo: number;
  readonly hi: number;
}

const fixed = (a: number): Value => ({ node: null, a, b: 0, lo: 0, hi: 0 });
const moving = (node: StyleNode, lo = 0, hi = 1): Value => ({ node, a: 0, b: 1, lo, hi });
const affine = (v: Value, k: number, c: number): Value =>
  k === 0 ? fixed(c) : { ...v, a: v.a * k + c, b: v.b * k };
const span = (v: Value): [low: number, high: number] => {
  const ends = [v.a + v.b * v.lo, v.a + v.b * v.hi];
  return [Math.min(...ends), Math.max(...ends)];
};

/** ProffieOS multiplies in 32 bits: two factors must stay below 2 × 32768. */
function checkFits(...factors: number[]): void {
  if (!(factors.reduce((product, x) => product * Math.abs(x), 1) < 1.99995)) {
    throw new CannotRoute('The numbers in this formula get too large for the saber.');
  }
}

/** The value as a ProffieOS function, 32768 for 1. */
function toNode(v: Value): StyleNode {
  if (!v.node || v.b === 0) {
    checkFits(v.a / 16);
    return int(v.a * FULL);
  }
  if (v.a === 0 && v.b === 1) return v.node;
  const reach = Math.abs(v.b) * Math.max(Math.abs(v.lo), Math.abs(v.hi));
  if (reach >= 1.9999 && reach < 3.9) {
    // Too far for one 32-bit product, so half of it twice.
    requireNoClock(v);
    const half = toNode(affine(v, 0.5, 0));
    return t('Sum', half, half);
  }
  checkFits(v.b, Math.max(Math.abs(v.lo), Math.abs(v.hi)));
  return t('Scale', v.node, int(v.a * FULL), int((v.a + v.b) * FULL));
}

function add(x: Value, y: Value): Value {
  if (!x.node) return affine(y, 1, x.a);
  if (!y.node) return affine(x, 1, y.a);
  const [[a, b], [c, d]] = [span(x), span(y)];
  return moving(t('Sum', toNode(x), toNode(y)), a + c, b + d);
}

function multiply(x: Value, y: Value): Value {
  if (!x.node) return affine(y, x.a, 0);
  if (!y.node) return affine(x, y.a, 0);
  const [[a, b], [c, d]] = [span(x), span(y)];
  checkFits(Math.max(Math.abs(a), Math.abs(b)), Math.max(Math.abs(c), Math.abs(d)));
  const corners = [a * c, a * d, b * c, b * d];
  return moving(t('Mult', toNode(x), toNode(y)), Math.min(...corners), Math.max(...corners));
}

/**
 * Keeps a value between two numbers. `ClampF` doesn't compile around the
 * simplest functions in ProffieOS 7.12, so a `HoldPeakF` that holds nothing
 * sits between them.
 */
function clamp(v: Value, min: number, max: number): Value {
  const [low, high] = span(v);
  if (low >= min && high <= max) return v;
  if (high <= min) return fixed(min);
  if (low >= max) return fixed(max);
  const [from, to] = [Math.max(low, min), Math.min(high, max)];
  return moving(t('ClampF', t('HoldPeakF', toNode(v), int(0), int(1e9)), from * FULL, to * FULL), from, to);
}

/** The smaller or larger of two values. */
function pick(x: Value, y: Value, smaller: boolean): Value {
  if (!x.node && !y.node) return fixed(smaller ? Math.min(x.a, y.a) : Math.max(x.a, y.a));
  if (!x.node) return pick(y, x, smaller);
  const [[a, b], [c, d]] = [span(x), span(y)];
  if (!y.node) return smaller ? clamp(x, Math.min(a, y.a), y.a) : clamp(x, y.a, Math.max(b, y.a));
  if (smaller ? b <= c : a >= d) return x;
  if (smaller ? d <= a : c >= b) return y;
  const [first, second] = smaller ? [y, x] : [x, y];
  // Each value is written twice, so both copies must agree; two clocks wouldn't.
  for (const v of [x, y]) requireNoClock(v);
  const [low, high] = smaller ? [Math.min(a, c), Math.min(b, d)] : [Math.max(a, c), Math.max(b, d)];
  checkFits(Math.max(b, d) - Math.min(a, c));
  return moving(t('Scale', t('IsLessThan', toNode(x), toNode(y)), toNode(first), toNode(second)), low, high);
}

function requireNoClock(v: Value): void {
  if (v.node && emitCode(v.node, { minified: true }).includes('PulsingF')) {
    throw new CannotRoute('The saber can’t compare a wave over time with something else, or stretch it past 1.');
  }
}

function magnitude(v: Value): Value {
  const [low, high] = span(v);
  if (low >= 0) return v;
  if (high <= 0) return affine(v, -1, 0);
  return pick(v, affine(v, -1, 0), false);
}

// ─── Sources ───

const trigger = (effect: string, fadeIn: number, hold: number, fadeOut: number) =>
  t('Trigger', effect, int(fadeIn), int(hold), int(fadeOut));
/** Jumps to full on a pulse, then fades over half a second. */
const fading = (pulse: StyleNode, holdMs = 100) => t('HoldPeakF', pulse, int(holdMs), int(2 * FULL));
const lockup = (type: string) => t('LockupPulseF', `SaberBase::LOCKUP_${type}`);

/** The `n`th blast of a series, each within a second of the one before. */
function blastsInARow(n: number): StyleNode {
  const over = t('IsLessThan', trigger('EFFECT_BLAST', 0, 1000, 0), int(1));
  const count = t('IncrementWithReset', t('EffectPulseF', 'EFFECT_BLAST'), over, int(n), int(1));
  return fading(t('IsGreaterThan', count, int(n - 1)));
}

/** Four sharp changes of direction, each soon after the last. A swing has two. */
function shaking(): StyleNode {
  const jolt = t('ThresholdPulseF', t('SwingAcceleration', 100));
  const over = quietFor(jolt, 400);
  return fading(t('IsGreaterThan', t('IncrementWithReset', jolt, over, int(4), int(1)), int(3)));
}

interface RouteSource {
  readonly name: string;
  /** What has to happen on the saber. */
  readonly says: string;
  readonly driver: (config: BladeConfig) => StyleNode;
}

const ms = (value: unknown, whenUnset: number) => (typeof value === 'number' && value >= 1 ? value : whenUnset);

const inLockup = (): StyleNode =>
  fading(t('Sum', lockup('NORMAL'), lockup('DRAG'), lockup('LIGHTNING_BLOCK'), lockup('MELT')), 0);
const inLightning = (): StyleNode => fading(lockup('LIGHTNING_BLOCK'), 0);

const TWIST: RouteSource = {
  name: 'Twist flick',
  says: 'A quick twist of the hilt.',
  driver: () => fading(t('ThresholdPulseF', t('TwistAcceleration', 20))),
};
const SWING: RouteSource = {
  name: 'Swing start',
  says: 'The moment a swing starts. It fades even if you keep swinging.',
  driver: () => fading(t('ThresholdPulseF', t('SwingSpeed', 250))),
};
const SHAKE: RouteSource = { name: 'Shake', says: 'Shaking the blade back and forth quickly.', driver: shaking };
const STAB: RouteSource = { name: 'Stab', says: 'A stab.', driver: () => trigger('EFFECT_STAB', 0, 100, 500) };
const BLAST: RouteSource = {
  name: 'Blaster block',
  says: 'Each blaster block, the usual click while the blade is on.',
  driver: () => trigger('EFFECT_BLAST', 0, 100, 500),
};
const TWO_BLASTS: RouteSource = {
  name: '2 blocks in a row',
  says: 'Two blaster blocks within a second. The saber sends the same signal for every kind of click.',
  driver: () => blastsInARow(2),
};
const HOLD: RouteSource = { name: 'Lockup', says: 'As long as a lockup, drag, melt or lightning block lasts.', driver: inLockup };
const LIGHTNING: RouteSource = { name: 'Lightning block', says: 'As long as a lightning block lasts.', driver: inLightning };

/** Every source that runs on the saber. */
export const ROUTE_SOURCES: Readonly<Record<string, RouteSource>> = {
  swing: { name: 'Swing', says: 'How fast you swing.', driver: () => t('SwingSpeed', 400) },
  angle: { name: 'Angle', says: 'Where the blade points: nothing straight down, full straight up.', driver: () => t('BladeAngle') },
  twist: { name: 'Twist', says: 'How far the hilt is turned: full at a quarter turn either way.', driver: () => t('TwistAngle') },
  sound: { name: 'Sound', says: 'How loud the saber is.', driver: () => t('NoisySoundLevel') },
  battery: { name: 'Battery', says: 'How full the battery is.', driver: () => t('BatteryLevel') },
  time: { name: 'Time', says: 'A slow rise and fall, ten seconds each round.', driver: () => t('PulsingF', int(10000)) },
  clash: {
    name: 'Clash',
    says: 'Each clash. Harder hits push further, and it fades in half a second.',
    driver: () => t('Mult', trigger('EFFECT_CLASH', 0, 100, 500), t('Scale', t('ClashImpactF'), int(FULL * 0.4), int(FULL))),
  },
  lockup: HOLD,
  ignition: {
    name: 'Ignition',
    says: 'Rises while the blade lights up, then fades.',
    driver: (config) => trigger('EFFECT_IGNITION', ms(config.ignitionMs, 300), 0, 500),
  },
  retraction: {
    name: 'Retraction',
    says: 'Rises while the blade goes out.',
    driver: (config) => trigger('EFFECT_RETRACTION', ms(config.retractionMs, 500), 0, 0),
  },
  'aux-click': BLAST,
  'aux-hold': LIGHTNING,
  'aux-double-click': TWO_BLASTS,
  'gesture-twist': TWIST,
  'gesture-stab': STAB,
  'gesture-swing': SWING,
  'gesture-clash': { name: 'Clash hit', says: 'Each clash, the same for soft and hard hits.', driver: () => trigger('EFFECT_CLASH', 0, 100, 500) },
  'gesture-shake': SHAKE,
};

/** What each button or gesture event in a saved route stands for. */
export const ROUTE_EVENTS: Readonly<Record<string, RouteSource>> = {
  click: BLAST,
  'double-click': TWO_BLASTS,
  'triple-click': { name: '3 blocks in a row', says: 'Three blaster blocks, each within a second of the last.', driver: () => blastsInARow(3) },
  'long-press': { name: 'Force', says: 'The Force effect. Buttons & Gestures shows how your buttons set it off.', driver: () => trigger('EFFECT_FORCE', 100, 300, 400) },
  hold: HOLD,
  'click-and-hold': LIGHTNING,
  'held-plus-other-click': LIGHTNING,
  swing: SWING,
  stab: STAB,
  thrust: STAB,
  twist: TWIST,
  shake: SHAKE,
};

const isEventSource = (id: string) => /^(aux|gesture)-/.test(id);

/** Why a source can't drive anything on the saber, or null when it can. */
export function whySourceNotLive(id: string): string | null {
  if (id === 'preon') return 'The blade is still dark during preon, so nothing would show.';
  return id in ROUTE_SOURCES ? null : 'The saber doesn’t have this source.';
}

function sourceOf(route: Route): RouteSource {
  const id = route.source ?? '';
  const reason = whySourceNotLive(id);
  if (reason) throw new CannotRoute(reason);
  const event = route.triggerEvent;
  if (event === undefined || !isEventSource(id)) return ROUTE_SOURCES[id]!;
  const source = ROUTE_EVENTS[event];
  if (!source) throw new CannotRoute('The saber doesn’t know this button or gesture.');
  return source;
}

// ─── Formulas ───

/** `k` when the formula is `time × k` plus a constant, else null. */
function timesTime(e: RouteExpression): number | null {
  if (e.kind === 'var') return e.id === 'time' ? 1 : null;
  if (e.kind === 'unary') return negate(timesTime(e.operand));
  if (e.kind !== 'binary') return null;
  const [left, right] = [timesTime(e.lhs), timesTime(e.rhs)];
  const [c, d] = [constant(e.lhs), constant(e.rhs)];
  if (left !== null && d !== null) return e.op === '*' ? left * d : e.op === '/' ? left / d : left;
  if (right !== null && c !== null && e.op !== '/') return e.op === '*' ? right * c : e.op === '-' ? -right : right;
  return null;
}

const negate = (x: number | null) => (x === null ? null : -x);

function constant(e: RouteExpression): number | null {
  try {
    const v = formula(e, null);
    return v.node ? null : v.a;
  } catch (error) {
    if (error instanceof CannotRoute) return null;
    throw error;
  }
}

/** A wave from 0 to 1 and back, `k` radians per ms. */
function wave(k: number): Value {
  const period = Math.round((2 * Math.PI) / Math.abs(k));
  if (!(period >= 1 && period < 1e8)) throw new CannotRoute('This wave is too fast or too slow for the saber.');
  return moving(t('PulsingF', int(period)));
}

/** 0 to 1 spread over -1 to 1, a hair short so 32-bit products still fit. */
const bothWays = (v: Value): Value => affine(v, 1.9998, -0.9999);

/** A formula as a saber value. In formulas, angle runs from -1 to 1. */
function formula(e: RouteExpression, config: BladeConfig | null): Value {
  switch (e.kind) {
    case 'literal':
      return fixed(e.value);
    case 'var': {
      if (e.id === 'time') throw new CannotRoute('Put time inside sin( ), such as sin(time * 0.001).');
      if (!config) throw new CannotRoute('');
      if (e.id === 'angle') return bothWays(moving(t('BladeAngle')));
      if (e.id === 'twist') return moving(t('TwistAngle', 1));
      return moving(sourceOf({ source: e.id } as Route).driver(config));
    }
    case 'unary':
      return affine(formula(e.operand, config), -1, 0);
    case 'binary': {
      const [x, y] = [formula(e.lhs, config), formula(e.rhs, config)];
      if (e.op === '+') return add(x, y);
      if (e.op === '-') return add(x, affine(y, -1, 0));
      if (e.op === '*') return multiply(x, y);
      if (y.node || y.a === 0) throw new CannotRoute('The saber can only divide by a fixed number.');
      return affine(x, 1 / y.a, 0);
    }
    case 'call':
      return call(e.fn, e.args, config);
    default:
      throw new CannotRoute('This formula can’t be read. Type it again.');
  }
}

function call(fn: string, args: readonly RouteExpression[], config: BladeConfig | null): Value {
  const arg = (i: number): Value => {
    const e = args[i];
    return e ? formula(e, config) : fixed(0);
  };
  switch (fn) {
    case 'sin':
    case 'cos': {
      const c = args[0] ? constant(args[0]) : 0;
      if (c !== null) return fixed(fn === 'sin' ? Math.sin(c) : Math.cos(c));
      const k = args[0] ? timesTime(args[0]) : null;
      if (!k) throw new CannotRoute(`On the saber, ${fn}( ) only works on time.`);
      return bothWays(wave(k));
    }
    case 'abs': {
      // A wave folded at zero is a wave at twice the speed.
      const [inner] = args;
      if (inner?.kind === 'call' && (inner.fn === 'sin' || inner.fn === 'cos') && inner.args[0]) {
        const k = timesTime(inner.args[0]);
        if (k) return wave(2 * k);
      }
      return magnitude(arg(0));
    }
    case 'min':
      return pick(arg(0), arg(1), true);
    case 'max':
      return pick(arg(0), arg(1), false);
    case 'clamp':
      return pick(pick(arg(0), arg(1), false), arg(2), true);
    case 'lerp':
      return add(arg(0), multiply(add(arg(1), affine(arg(0), -1, 0)), arg(2)));
    default: {
      const x = arg(0);
      if (x.node) throw new CannotRoute('The saber can’t round a moving value.');
      return fixed(fn === 'floor' ? Math.floor(x.a) : fn === 'ceil' ? Math.ceil(x.a) : Math.round(x.a));
    }
  }
}

function driverOf(route: Route, config: BladeConfig): Value {
  if (route.expression) {
    return formula('ast' in route.expression ? route.expression.ast : route.expression, config);
  }
  return moving(sourceOf(route).driver(config));
}

// ─── Sliders ───

interface RouteSlider {
  readonly min: number;
  readonly max: number;
  /** Where the slider stands when nothing set it. */
  readonly rest: number;
  /** Something else that has to be on for it to show. */
  readonly needs?: (config: BladeConfig) => string | null;
}

const needs = (key: string, name: string) => (config: BladeConfig) =>
  isOn(config, key) ? null : `Turn up ${name}, or this has nothing to change.`;
const noise = needs('noiseIntensity', 'Noise Intensity');
const bands = needs('colorBrightnessWave', 'Brightness Wave');
const swings = (config: BladeConfig) =>
  config.motionSwingColorShift || isOn(config, 'motionSwingBrighten')
    ? null
    : 'Turn up Swing Brighten or pick a swing color, or this has nothing to change.';
const tip = (config: BladeConfig) => (config.tipColor ? null : 'Pick a tip color, or this has nothing to change.');

const percent = (rest = 0, need?: RouteSlider['needs']): RouteSlider => ({ min: 0, max: 100, rest, needs: need });

/** Every slider a route can move while the saber runs. */
export const ROUTE_SLIDERS: Readonly<Record<string, RouteSlider>> = {
  shimmer: { min: 0, max: 1, rest: 0 },
  noiseIntensity: percent(),
  noiseScale: { min: 1, max: 100, rest: 30, needs: noise },
  noiseSpeed: percent(20, noise),
  noiseOctaves: { min: 1, max: 6, rest: 2, needs: noise },
  noiseTurbulence: percent(0, noise),
  motionSwingSensitivity: percent(50, swings),
  motionAngleInfluence: percent(),
  motionTwistResponse: percent(),
  motionSmoothing: percent(0, swings),
  motionSwingBrighten: percent(),
  colorHueShiftSpeed: percent(),
  colorSaturationPulse: percent(),
  colorBrightnessWave: percent(),
  colorFlickerRate: percent(),
  colorFlickerDepth: percent(30, needs('colorFlickerRate', 'Flicker Rate')),
  spatialWaveSpeed: percent(30, bands),
  spatialSpread: percent(50, bands),
  spatialPhase: { min: 0, max: 360, rest: 0, needs: bands },
  blendSecondaryAmount: percent(0, (config) => {
    const second = config.blendSecondaryStyle;
    return typeof second === 'string' && second !== '' && second !== config.style
      ? null
      : 'Pick a second style, or this has nothing to change.';
  }),
  tipLength: { min: 0, max: 50, rest: 10, needs: tip },
  tipFade: percent(50, tip),
  emitterFlare: percent(),
  emitterFlareWidth: { min: 0, max: 50, rest: 5, needs: needs('emitterFlare', 'Emitter Flare') },
};

const BASE_COLOR = /^baseColor\.([rgb])$/;

/** Why a setting can't be routed, or null when it can. */
export function whyNotLive(target: string): string | null {
  if (target in ROUTE_SLIDERS || BASE_COLOR.test(target)) return null;
  if (/\.[rgb]$/.test(target)) return 'The saber can’t change this color while it runs. A live slider can move the base color.';
  if (target === 'spatialWaveFrequency') return 'The saber can’t change the number of stripes while it runs.';
  if (/Ms$|Threshold$|^(stutter|glitch|spark|wipe|shatter)/.test(target)) {
    return 'Ignition and retraction settings are fixed once they are on the saber.';
  }
  if (/^(lockup|drag|melt|stab|blast|clash)/.test(target)) {
    return 'Effect settings are fixed once they are on the saber.';
  }
  return 'The saber can’t change this setting while it runs.';
}

/** What to turn on before a route to `target` shows, or null. */
export function whatRouteNeeds(config: BladeConfig, target: string): string | null {
  return ROUTE_SLIDERS[target]?.needs?.(config) ?? null;
}

const settingOf = (config: BladeConfig, key: string, slider: RouteSlider): number => {
  const value = config[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : slider.rest;
};

function combine(now: Value, driver: Value, how: Route['combinator']): Value {
  switch (how) {
    case 'replace': return driver;
    case 'multiply': return multiply(now, driver);
    case 'min': return pick(now, driver, true);
    case 'max': return pick(now, driver, false);
    default: return add(now, driver);
  }
}

/** One route on top of where its slider is, kept inside the slider's range. */
const step = (now: Value, route: Route, config: BladeConfig): Value =>
  clamp(combine(now, affine(driverOf(route, config), route.amount, 0), route.combinator), 0, 1);

/** Routes in order; one that can't run is reported and skipped. */
function follow(config: BladeConfig, key: string, skipped?: (route: Route, reason: string) => void): Value {
  const slider = ROUTE_SLIDERS[key]!;
  let value = clamp(fixed((settingOf(config, key, slider) - slider.min) / (slider.max - slider.min)), 0, 1);
  for (const route of routesOf(config)) {
    if (route.target !== key || route.bypassed) continue;
    try {
      const next = step(value, route, config);
      if (!next.node) {
        throw new CannotRoute(
          value.a === 0 && route.combinator === 'multiply'
            ? 'The slider is at 0, and multiplying keeps it there. Turn it up or use Add.'
            : route.combinator === 'min' && value.a === 0
              ? 'The slider is at 0, which is already the lower of the two. Turn it up or use Add.'
              : 'This live slider doesn’t move anything here.',
        );
      }
      value = next;
    } catch (error) {
      if (!(error instanceof CannotRoute)) throw error;
      skipped?.(route, error.message);
    }
  }
  return value;
}

/** What drives a slider, 0-32768 over its whole range, or null when it stands still. */
export function live(config: BladeConfig, key: string): StyleNode | null {
  if (!routesOf(config).some((r) => r.target === key && !r.bypassed)) return null;
  const value = follow(config, key);
  return value.node ? toNode(value) : null;
}

/** True when a slider is up or a route can move it. */
export function isOn(config: BladeConfig, key: string): boolean {
  return Number(config[key]) > 0 || live(config, key) !== null;
}

/**
 * A number in the code that depends on a slider: fixed, or live between its
 * values at the two ends. `f` has to be a straight line.
 */
export function dial(config: BladeConfig, key: string, f: (setting: number) => number): StyleNode {
  const slider = ROUTE_SLIDERS[key]!;
  if (!live(config, key)) return int(f(settingOf(config, key, slider)));
  const [from, to] = [f(slider.min) / FULL, f(slider.max) / FULL];
  return toNode(affine(follow(config, key), to - from, from));
}

// ─── Base color ───

/**
 * Draws the style once at rest and once per source at full, and mixes between
 * them, because ProffieOS colors can't take a moving number.
 */
export function withColorRoutes(buildStyle: (config: BladeConfig) => StyleNode): (config: BladeConfig) => StyleNode {
  return (config) => {
    const routes = colorRoutes(config);
    if (routes.length === 0) return buildStyle(config);
    const groups = new Map<string, StyleNode>();
    for (const { driver, code } of routes) groups.set(code, normalized(driver));
    const colorAt = (full: string | null): RGB => {
      const color = { ...config.baseColor };
      for (const { route, channel, driver, code } of routes) {
        const at = driver.a + driver.b * (code === full ? driver.hi : driver.lo);
        const now = fixed(color[channel] / 255);
        const next = combine(now, fixed(at * route.amount), route.combinator);
        color[channel] = Math.round(Math.max(0, Math.min(1, next.a)) * 255);
      }
      return color;
    };
    let style = buildStyle({ ...config, baseColor: colorAt(null) });
    for (const [code, driver] of groups) {
      style = t('Mix', driver, style, buildStyle({ ...config, baseColor: colorAt(code) }));
    }
    return style;
  };
}

interface ColorRoute {
  readonly route: Route;
  readonly channel: 'r' | 'g' | 'b';
  readonly driver: Value;
  readonly code: string;
}

function colorRoutes(config: BladeConfig, skipped?: (route: Route, reason: string) => void): ColorRoute[] {
  return routesOf(config).flatMap((route): ColorRoute[] => {
    const channel = BASE_COLOR.exec(route.target)?.[1] as 'r' | 'g' | 'b' | undefined;
    if (!channel || route.bypassed) return [];
    try {
      const driver = driverOf(route, config);
      if (!driver.node) throw new CannotRoute('This live slider doesn’t move the color.');
      return [{ route, channel, driver, code: emitCode(normalized(driver), { minified: true }) }];
    } catch (error) {
      if (!(error instanceof CannotRoute)) throw error;
      skipped?.(route, error.message);
      return [];
    }
  });
}

/** The driver itself from 0 to 32768, whatever it was scaled to. */
function normalized({ node, lo, hi }: Value): StyleNode {
  const k = 1 / (hi - lo);
  return toNode({ node, a: -lo * k, b: k, lo, hi });
}

// ─── Reporting ───

export interface RouteReport {
  readonly id: string;
  readonly target: string;
  /** False when the route is left out of the code. */
  readonly live: boolean;
  /** Why it is left out, or what it still needs before it shows. */
  readonly note: string | null;
}

/** What each route does in the exported code, in order. */
export function describeRoutes(config: BladeConfig): RouteReport[] {
  const reasons = new Map<Route, string>();
  const skip = (route: Route, reason: string) => reasons.set(route, reason);
  for (const route of routesOf(config)) {
    const reason = route.bypassed ? 'Switched off.' : whyNotLive(route.target);
    if (reason) skip(route, reason);
  }
  for (const key of new Set(routesOf(config).map((r) => r.target))) {
    if (key in ROUTE_SLIDERS) follow(config, key, skip);
  }
  colorRoutes(config, skip);
  return routesOf(config).map((route) => {
    const reason = reasons.get(route) ?? null;
    return {
      id: route.id,
      target: route.target,
      live: reason === null,
      note: reason ?? whatRouteNeeds(config, route.target),
    };
  });
}

/** Comment above the exported style: each route once, live or left out. */
export function routeComment(config: BladeConfig): string {
  const routes = routesOf(config);
  if (routes.length === 0) return '';
  const oneLine = (text: string) => text.replace(/\s+/g, ' ').replace(/\\/g, '');
  const reports = describeRoutes(config);
  const lines = routes.map((route, i) => {
    const typed = route.expression && 'ast' in route.expression ? route.expression.source : 'formula';
    const from = route.source === null ? typed : [route.source, route.triggerEvent].filter(Boolean).join(' ');
    const { live: runs, note } = reports[i]!;
    const what = `${from} -> ${route.target}, ${route.combinator} ${Math.round(route.amount * 100)}%`;
    return `//   ${runs ? 'live' : 'left out'}: ${oneLine(`${what}${note ? ` (${note})` : ''}`)}`;
  });
  return ['// Live sliders in this design:', ...lines, ''].join('\n') + '\n';
}
