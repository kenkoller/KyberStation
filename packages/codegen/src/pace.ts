// ─── Pace: how an ignition or retraction gets going ───
//
// `config.ignitionEasing` and `retractionEasing` name a pace, and
// `ignitionCurve` / `retractionCurve` hold a drawn one for 'custom-curve'.
// ProffieOS can bend the time of any transition with a power
// (transitions/base.h), one for the start and one for the end:
//
//   BendTimePowInvX<BendTimePowX<Int<ms>, start>, end>   =   1 - (1 - x^start)^end
//
// That is exact for the paces that start or end slow, and within 3 % for the
// ones that do both. What a power can't do (bouncing, odd drawn curves) moves
// the edge of the light itself, with `Trigger`.
//
// Designs also come from share links and files, so nothing here trusts the
// shape of what it reads.

import { darkWhere, FOREVER_MS, HILT, HOLD_MS, MIDDLE, progress as ramp, slowsDown, speedsUp, time, travel } from './lightTransitions.js';
import type { OnOffEffect } from './lightTransitions.js';
import { FULL, int, part, t } from './motionStyles.js';
import { changeTimes, plain, TIME_SHAPERS, timedOf, timeOf } from './soundMatch.js';
import type { StyleNode } from './types.js';

/** [x1, y1, x2, y2] of a cubic Bézier from (0,0) to (1,1), as in CSS. */
export type CurvePoints = [number, number, number, number];
/** Same as the engine's EasingConfig. */
export type Easing = { type: 'preset'; name: string } | { type: 'cubic-bezier'; controlPoints: CurvePoints };

/** What the page offers. The ids are the names designs have always used. */
export const PACES = [
  { id: 'linear', label: 'Even' },
  { id: 'ease-in-quad', label: 'Starts slow' },
  { id: 'ease-in-quart', label: 'Starts very slow' },
  { id: 'ease-out-quad', label: 'Starts fast' },
  { id: 'ease-out-quart', label: 'Starts very fast' },
  { id: 'ease-in-out-cubic', label: 'Slow at both ends' },
  { id: 'bounce', label: 'Bounces first' },
] as const;

/** Names in older designs. They keep their own shape. */
export const OLDER_PACES: Readonly<Record<string, string>> = {
  'ease-in-cubic': 'Starts slow, a bit more',
  'ease-out-cubic': 'Starts fast, a bit more',
  'ease-in-out-quad': 'Slow at both ends, a bit less',
  'ease-in-out-quart': 'Slow at both ends, a bit more',
  'ease-in-expo': 'Starts extremely slow',
  'ease-out-expo': 'Starts extremely fast',
  elastic: 'Waits, then jumps',
  snap: 'Starts slow, ends quickly',
};

/** Powers for the start and the end. The last seven are the closest fit. */
export const POWERS: Readonly<Record<string, readonly [number, number]>> = {
  'ease-in-quad': [2, 1], 'ease-out-quad': [1, 2],
  'ease-in-cubic': [3, 1], 'ease-out-cubic': [1, 3],
  'ease-in-quart': [4, 1], 'ease-out-quart': [1, 4],
  'ease-in-out-quad': [2.24, 2.87], 'ease-in-out-cubic': [3.3, 6.37], 'ease-in-out-quart': [4.31, 13.07],
  'ease-in-expo': [5.41, 0.84], 'ease-out-expo': [0.89, 4.96], snap: [3.49, 1.09], elastic: [33.12, 2.96],
};

export interface Powers { start: number; end: number }
export type Pace =
  | ({ kind: 'powers' } & Powers)
  | { kind: 'bounce' }
  /** Straight pieces between points, and the closest powers. */
  | { kind: 'steps'; points: readonly (readonly [x: number, y: number])[]; closest: Powers };

/** Two hops, then the whole way. In shares of the time and of the way. */
const HOPS = [
  { at: 1 / 11, takes: 2 / 11, height: 1 / 16 },
  { at: 3 / 11, takes: 4 / 11, height: 1 / 4 },
];
const LAST_HOP = 7 / 11;

const powers = ({ start, end }: Powers) => (x: number) => 1 - (1 - x ** start) ** end;

/** How much of the way is done at `x`, both 0-1. */
export function paceAt(pace: Pace | null, x: number): number {
  if (!pace) return x;
  if (pace.kind === 'powers') return powers(pace)(x);
  if (pace.kind === 'bounce') {
    if (x >= LAST_HOP) return 1 - ((1 - x) / (1 - LAST_HOP)) ** 2;
    const hop = HOPS.find(({ at, takes }) => x >= at && x < at + takes);
    return hop ? hop.height * (1 - ((2 * (x - hop.at)) / hop.takes - 1) ** 2) : 0;
  }
  const i = Math.max(1, pace.points.findIndex(([at]) => at >= x));
  const [[x0, y0], [x1, y1]] = [pace.points[i - 1]!, pace.points[i]!];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

// ─── Drawn curves ───

export const DEFAULT_CURVE: CurvePoints = [0.25, 0.1, 0.25, 1];
/** Off by more than this, a curve gets steps instead of powers. */
const CLOSE_ENOUGH = 0.04;
const STEPS = 8;
const SAMPLES = Array.from({ length: 39 }, (_, i) => (i + 1) / 40);

const isPoints = (value: unknown): value is CurvePoints =>
  Array.isArray(value) && value.length === 4 && value.every((x) => typeof x === 'number' && Number.isFinite(x));

type Curve = (x: number) => number;
const cubic = (a: number, b: number, k: number) => 3 * a * k * (1 - k) ** 2 + 3 * b * (1 - k) * k * k + k ** 3;

/** The parameter of the curve at `x`. It only goes up, so search by halves. */
function parameterAt(x1: number, x2: number, x: number): number {
  let [low, high] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (cubic(x1, x2, middle) < x) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

const furthest = (a: Curve, b: Curve) => Math.max(...SAMPLES.map((x) => Math.abs(a(x) - b(x))));

function closestPowers(curve: Curve): Powers {
  const wanted = SAMPLES.map(curve);
  const off = ([a, b]: readonly number[]) => {
    const own = powers({ start: Math.exp(a!), end: Math.exp(b!) });
    return SAMPLES.reduce((sum, x, i) => sum + (own(x) - wanted[i]!) ** 2, 0);
  };
  let [best, least] = [[0, 0], off([0, 0])];
  for (let step = 1; step > 0.004;) {
    let better = false;
    for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
      const next = [best[0]! + da * step, best[1]! + db * step];
      const now = off(next);
      if (Math.max(...next.map(Math.abs)) <= 3.5 && now < least - 1e-9) [best, least, better] = [next, now, true];
    }
    if (!better) step /= 2;
  }
  const [start, end] = best.map((x) => Math.round(Math.exp(x) * 100) / 100) as [number, number];
  return { start, end };
}

/** Puts each new point where the straight pieces are furthest off, until they are `near` enough. */
function straightPieces(curve: Curve, closest: Powers, near = 0): Extract<Pace, { kind: 'steps' }> {
  let points: [number, number][] = [[0, 0], [1, 1]];
  while (points.length <= STEPS) {
    const gap = (x: number) => Math.abs(curve(x) - paceAt({ kind: 'steps', points, closest }, x));
    const x = SAMPLES.reduce((worst, at) => (gap(at) > gap(worst) ? at : worst));
    if (gap(x) < near) break;
    points = [...points, [x, Math.round(curve(x) * 1000) / 1000] as [number, number]].sort((a, b) => a[0] - b[0]);
  }
  return { kind: 'steps', points, closest };
}

const drawn = new Map<string, Pace | null>();

function curvePace(points: unknown): Pace | null {
  const [x1, y1, x2, y2] = (isPoints(points) ? points : DEFAULT_CURVE).map((x) => Math.max(0, Math.min(1, x))) as CurvePoints;
  const key = [x1, y1, x2, y2].join();
  if (!drawn.has(key)) {
    const curve = (x: number) => cubic(y1, y2, parameterAt(x1, x2, x));
    const closest = closestPowers(curve);
    if (drawn.size > 200) drawn.clear();
    drawn.set(key, furthest(curve, (x) => x) < 0.005 ? null
      : furthest(curve, powers(closest)) <= CLOSE_ENOUGH ? { kind: 'powers', ...closest }
        : straightPieces(curve, closest));
  }
  return drawn.get(key)!;
}

/** The pace a design asks for, or null for an even one. */
export function readPace(easing: unknown): Pace | null {
  if (typeof easing !== 'object' || easing === null) return null;
  const { type, name, controlPoints } = easing as { type?: unknown; name?: unknown; controlPoints?: unknown };
  if (type === 'cubic-bezier') return isPoints(controlPoints) ? curvePace(controlPoints) : null;
  if (type !== 'preset' || typeof name !== 'string') return null;
  if (name === 'bounce') return { kind: 'bounce' };
  const own = Object.hasOwn(POWERS, name) ? POWERS[name] : undefined;
  return own ? { kind: 'powers', start: own[0], end: own[1] } : null;
}

/** The pace of 'custom-curve'. */
export const readCurve = (points: unknown): Pace | null => curvePace(points);

// ─── Exporting ───

/** Where the light goes, for the paces that move its edge themselves. */
export type PaceShape = 'hilt' | 'center' | 'whole' | 'hilt first';

const bent = (ms: StyleNode, { start, end }: Powers): StyleNode => {
  const started = start === 1 ? ms : speedsUp(ms, start);
  return end === 1 ? started : slowsDown(started, end);
};

/** `TrX<time>` or the first part of a TrConcat: where its time is. */
const timeIndex = (n: StyleNode) => (n.name.startsWith('TrWipeSparkTip') ? 1 : 0);

function bendTime(n: StyleNode, by: Powers): StyleNode {
  if (n.name === 'TrConcat') return { ...n, args: [bendTime(n.args[0]!, by), ...n.args.slice(1)] };
  const at = timeIndex(n);
  const own = n.args[at]!;
  const ms = own.type === 'integer' && own.args.length === 0 ? int(Number(own.name)) : own;
  return { ...n, name: n.name.replace(/X?$/, 'X'), args: n.args.map((a, i) => (i === at ? bent(ms, by) : a)) };
}

/** 0 to 32768 on the way, over `ms`. */
function progress(pace: Exclude<Pace, { kind: 'powers' }>, effect: OnOffEffect, ms: number): StyleNode {
  if (pace.kind === 'steps') {
    return travel(effect, 0, pace.points.slice(1).map(([x, y], i) => {
      const at = pace.points[i]![0];
      return { at: at * ms, takes: (x - at) * ms, to: y };
    }));
  }
  // v * (2 - v) turns a ramp up into the rise of a hop, and one up and down into a whole hop.
  const hop = (height: number, ramp: () => StyleNode) =>
    t('Scale', t('Mult', ramp(), t('Scale', ramp(), part(2), part(1))), int(0), part(height));
  const delay = (at: number) => int(Math.round(at * ms));
  return t('Sum',
    ...HOPS.map(({ at, takes, height }) => hop(height, () =>
      t('Trigger', effect, time((takes / 2) * ms), int(0), time((takes / 2) * ms), delay(at)))),
    hop(1, () => t('Trigger', effect, time((1 - LAST_HOP) * ms), int(HOLD_MS), int(0), delay(LAST_HOP))));
}

/** The blade when the light has come (or gone) as far as `done`. */
function frame(shape: PaceShape, igniting: boolean, done: StyleNode): StyleNode {
  // A dark stretch as long as the blade, moved in or out.
  const darkness = (from: number, to: number) => darkWhere(t('LinearSectionF', t('Scale', done, part(from), part(to)), part(1)));
  switch (shape) {
    case 'hilt': return igniting ? darkness(0.5, 1.5) : darkness(1.5, 0.5);
    case 'hilt first': return darkness(-0.5, 0.5);
    case 'whole': return darkWhere(igniting ? t('Scale', done, part(1), HILT) : done);
    case 'center': return darkWhere(t('Scale',
      t('LinearSectionF', MIDDLE, igniting ? done : t('Scale', done, part(1), int(0))), part(1), int(0)));
  }
}

const moved = (shape: PaceShape, pace: Exclude<Pace, { kind: 'powers' }>, effect: OnOffEffect, ms: number): StyleNode =>
  t('TrConcat', 'TrInstant', frame(shape, effect === 'EFFECT_IGNITION', progress(pace, effect, ms)), t('TrDelayX', time(ms)));

/**
 * `even`, a transition of `ms`, at another pace. `shape` is null when only its
 * time can be bent; it then takes the closest it can do, or stays even.
 */
export function atPace(even: StyleNode, pace: Pace, shape: PaceShape | null, effect: OnOffEffect, ms: number): StyleNode {
  if (pace.kind === 'powers') return bendTime(even, pace);
  if (shape) return moved(shape, pace, effect, ms);
  return pace.kind === 'steps' ? bendTime(even, pace.closest) : even;
}

// ─── Transitions made of parts ───
//
// Each part starts and ends when the pace gets there, and runs at its own
// stretch of the pace in between.

/** So long that rounding doesn't matter, and the code has the same form at every length. */
const LONG_MS = 50_000;
/** Every piece of a ramp is more code on the saber, and some have six ramps. */
const RAMP_CLOSE_ENOUGH = 0.06;

/** Share of the time at which `done` (0-1) of the way is done. */
const whenDone = ({ start, end }: Powers, done: number) => (1 - (1 - done) ** (1 / end)) ** (1 / start);

interface Stretch {
  closest: Powers;
  /** For a ramp, which only straight pieces can bend. */
  points: Extract<Pace, { kind: 'steps' }>['points'];
}
const stretches = new Map<string, Stretch | null>();

/** The pace between two moments of the even one, or null where it is as good as even. */
function stretchOf(by: Powers, from: number, to: number): Stretch | null {
  const [a, b] = [from, to].map((x) => Math.round(x * 500) / 500) as [number, number];
  const key = [by.start, by.end, a, b].join();
  if (!stretches.has(key)) {
    const [first, last] = [whenDone(by, a), whenDone(by, b)];
    const curve = (x: number) => (powers(by)(first + x * (last - first)) - a) / (b - a);
    const even = b <= a || furthest(curve, (x) => x) < 0.02;
    const closest = even || (a === 0 && b === 1) ? by : closestPowers(curve);
    if (stretches.size > 5000) stretches.clear();
    stretches.set(key, even ? null : { closest, points: straightPieces(curve, closest, RAMP_CLOSE_ENOUGH).points });
  }
  return stretches.get(key)!;
}

/** A transition made of parts, at another pace. */
export const bendParts = (build: (ms: number) => StyleNode, by: Powers, ms: number): StyleNode =>
  changeTimes(bendLong(build(LONG_MS), by, LONG_MS), (at) => time((at * ms) / LONG_MS));

function bendLong(even: StyleNode, by: Powers, whole: number): StyleNode {
  const share = (ms: number) => Math.max(0, Math.min(1, ms / whole));
  const when = (ms: number) => whenDone(by, share(ms)) * whole;

  const longerBy = (n: StyleNode, times: number): StyleNode => {
    const ms = plain(n);
    if (ms !== null) return ms <= 0 || ms === FOREVER_MS ? n : time(ms * times);
    const at = TIME_SHAPERS[n.name] ?? [];
    return { ...n, args: n.args.map((a, i) => (at.includes(i) ? longerBy(a, times) : a)) };
  };
  /** Bends the time itself, inside whatever the part does with it. */
  const inner = (n: StyleNode, change: (n: StyleNode) => StyleNode): StyleNode =>
    (/^(BendTime|ReverseTime)/.test(n.name) ? { ...n, args: [inner(n.args[0]!, change), ...n.args.slice(1)] } : change(n));

  /** The part that starts `from` ms in, and when it ends. */
  const visit = (n: StyleNode, from: number): { node: StyleNode; to: number } => {
    if (n.name === 'Trigger') {
      const [effect, takes, hold, , delay] = n.args;
      const [start, length] = [timeOf(delay), timeOf(takes)];
      if (plain(hold!) !== HOLD_MS) return { node: n, to: from };
      const [begins, ends] = [when(start), when(start + length)];
      const own = effect!.name as OnOffEffect;
      const stretch = stretchOf(by, share(start), share(start + length));
      const points = stretch?.points ?? [];
      if (points.length < 3) return { node: ramp(own, ends - begins, begins), to: from };
      return {
        node: travel(own, 0, points.slice(1).map(([x, y], i) => {
          const at = points[i]![0];
          return { at: begins + at * (ends - begins), takes: (x - at) * (ends - begins), to: y };
        })),
        to: from,
      };
    }
    const timed = timedOf(n.name);
    if (timed) {
      const main = timed.times[0]!;
      const length = timeOf(n.args[main]);
      const to = from + length;
      const longer = (when(to) - when(from)) / length;
      const stretch = n.name.startsWith('TrDelay') ? null : stretchOf(by, share(from), share(to));
      const args = n.args.map((a, i) => {
        if (!timed.times.includes(i)) return visit(a, from).node;
        const own = longerBy(a, longer);
        return i === main && stretch ? inner(own, (ms) => bent(ms, stretch.closest)) : own;
      });
      return { node: { ...n, args }, to };
    }
    let [at, last] = [from, from];
    const args = n.args.map((a) => {
      const part = visit(a, n.name === 'TrConcat' ? at : from);
      at = part.to;
      last = Math.max(last, part.to);
      return part.node;
    });
    return { node: { ...n, args }, to: last };
  };
  return visit(even, 0).node;
}

// ─── Reading exported code back in ───

const literal = (n: StyleNode | undefined): number | null => {
  const inner = n?.name === 'Int' ? n.args[0] : n;
  const value = inner && inner.args.length === 0 ? Number(inner.name) : NaN;
  return Number.isFinite(value) ? value : null;
};

const presetOf = ({ start, end }: Powers) =>
  Object.entries(POWERS).find(([, [a, b]]) => Math.abs(a - start) < 0.004 && Math.abs(b - end) < 0.004)?.[0];

/** Handles that draw `curve` as closely as they can. */
function handlesFor(curve: Curve): CurvePoints {
  let best: CurvePoints = DEFAULT_CURVE;
  let least = Infinity;
  const tenths = Array.from({ length: 11 }, (_, i) => i / 10);
  for (const x1 of tenths) {
    for (const x2 of tenths) {
      // For these x, the best y1 and y2 follow from two equations.
      let [aa, ab, bb, ar, br] = [0, 0, 0, 0, 0];
      const at = SAMPLES.map((x) => ({ k: parameterAt(x1, x2, x), y: curve(x) }));
      for (const { k, y } of at) {
        const [a, b, rest] = [3 * k * (1 - k) ** 2, 3 * (1 - k) * k * k, y - k ** 3];
        aa += a * a; ab += a * b; bb += b * b; ar += a * rest; br += b * rest;
      }
      const size = aa * bb - ab * ab;
      const fit = (y: number) => Math.round(Math.max(0, Math.min(1, y)) * 100) / 100;
      const [y1, y2] = [fit((ar * bb - br * ab) / size), fit((br * aa - ar * ab) / size)];
      const off = at.reduce((sum, { k, y }) => sum + (cubic(y1, y2, k) - y) ** 2, 0);
      if (off < least) [best, least] = [[x1, y1, x2, y2], off];
    }
  }
  return best;
}

export interface FoundPace {
  /** The same transition at an even pace, or where its light goes. */
  even: StyleNode | PaceShape;
  ms: number | null;
  /** One of the named paces, or else a drawn one. */
  name?: string;
  curve?: CurvePoints;
}

const written = (n: StyleNode): string => (n.args.length ? `${n.name}<${n.args.map(written)}>` : n.name);

function findMoved(node: StyleNode, effect: OnOffEffect): FoundPace | null {
  if (node.name !== 'TrConcat' || node.args.length !== 3 || node.args[2]!.name !== 'TrDelayX') return null;
  const ms = literal(node.args[2]!.args[0]);
  const code = written(node);
  if (!ms || !code.includes('Trigger<')) return null;
  const is = (shape: PaceShape, pace: Exclude<Pace, { kind: 'powers' }>) => written(moved(shape, pace, effect, ms)) === code;
  const shapes: PaceShape[] = ['hilt', 'center', 'whole', 'hilt first'];
  const bounces = shapes.find((shape) => is(shape, { kind: 'bounce' }));
  if (bounces) return { even: bounces, ms, name: 'bounce' };

  const points: [number, number][] = [[0, 0]];
  for (const [, takes, at, change] of code.matchAll(/Trigger<\w+,Int<(\d+)>,Int<\d+>,Int<0>,Int<(\d+)>>,Int<0>,Int<(-?\d+)>>/g)) {
    points.push([(Number(at) + Number(takes)) / ms, points.at(-1)![1] + Number(change) / FULL]);
  }
  if (points.length < 3) return null;
  const pace: Pace = { kind: 'steps', points, closest: { start: 1, end: 1 } };
  const steps = shapes.find((shape) => is(shape, pace));
  return steps ? { even: steps, ms, curve: handlesFor((x) => paceAt(pace, x)) } : null;
}

/** The pace in exported code (or code by hand that bends its time), or null when it is even. */
export function findPace(node: StyleNode, effect: OnOffEffect): FoundPace | null {
  const holder = node.name === 'TrConcat' ? node.args[0] : node;
  if (!holder) return null;
  const at = timeIndex(holder);
  let ms = holder.args[at];
  const power = { start: 1, end: 1 };
  if (ms && /^BendTimePowInvX?$/.test(ms.name)) {
    power.end = (literal(ms.args[1]) ?? NaN) / FULL;
    ms = ms.args[0];
  }
  if (ms && /^BendTimePowX?$/.test(ms.name)) {
    power.start = (literal(ms.args[1]) ?? NaN) / FULL;
    ms = ms.args[0];
  }
  if (!ms || ms === holder.args[at]) return findMoved(node, effect);
  if (!(power.start > 0 && power.end > 0)) return null;
  // `TrWipeX<Int<300>>` is `TrWipe<300>`, which is how the even ones are known.
  const fixed = literal(ms);
  const plain: StyleNode = fixed === null
    ? { ...holder, args: holder.args.map((a, i) => (i === at ? ms! : a)) }
    : { ...holder, name: holder.name.replace(/X$/, ''), args: holder.args.map((a, i) => (i === at ? int(fixed).args[0]! : a.name === 'Int' ? a.args[0]! : a)) };
  const name = presetOf(power);
  return {
    even: node.name === 'TrConcat' ? { ...node, args: [plain, ...node.args.slice(1)] } : plain,
    ms: fixed,
    ...(name ? { name } : { curve: handlesFor(powers(power)) }),
  };
}
