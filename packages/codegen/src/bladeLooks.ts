// ─── A look for each blade of a saber ───
//
// The design's own fields are the look of the main blade. `otherBlades.own`
// holds the looks of a staff's second blade or a crossguard's side blades; a
// blade without one follows the main blade.
//
// While another blade is being edited, the design's own fields are that
// blade's, so that every control in the app works on it, and the main blade's
// are kept in `otherBlades.main`. `wholeDesign` puts them back. Whatever
// leaves the editor (files, links, exports, pictures) goes through it.
//
// Blades are counted from the main one, which is 0.

import type { BladeConfig, RGB } from './ASTBuilder.js';

/** When a blade lights up. Mirrors the engine's type, like the ones below. */
export interface BladeStart {
  delayMs?: number;
  afterMain?: boolean;
}

export interface BladeLook {
  look?: Record<string, unknown>;
  start?: BladeStart;
}

export interface OtherBlades extends BladeStart {
  color?: RGB;
  own?: ReadonlyArray<BladeLook | null>;
  editing?: number;
  main?: Record<string, unknown>;
}

type Look = Record<string, unknown>;

/** Belongs to the saber or to the design as a whole, not to one blade. */
const WHOLE = /^(name|hiltId|propFileId|gestureDefines|ledCount|customLedCount|stripType|bladeType|litPart|crystal|otherBlades)$/;
/** Only the main blade, and the blades that follow it, can have phases. */
const PHASES = /^(phase|phases|phaseSwitch)$/;

const isRecord = (x: unknown): x is Look => typeof x === 'object' && x !== null && !Array.isArray(x);

/** The settings a blade can have for itself. */
const lookIn = (design: object): Look =>
  Object.fromEntries(Object.entries(design).filter(([key, value]) => !WHOLE.test(key) && !PHASES.test(key) && value !== undefined));

/** What no look can do without. One that came damaged takes it from the main blade. */
const REQUIRED = ['baseColor', 'clashColor', 'lockupColor', 'blastColor', 'style', 'shimmer', 'ignition', 'retraction', 'ignitionMs', 'retractionMs'];

/** A look with the parts of the design that belong to every blade. */
function complete(look: Look, design: BladeConfig): BladeConfig {
  const next = { ...look };
  for (const [key, value] of Object.entries(design)) {
    if (value !== undefined && (WHOLE.test(key) || (REQUIRED.includes(key) && next[key] === undefined))) next[key] = value;
  }
  return next as unknown as BladeConfig;
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (!isRecord(value)) return value;
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])]));
}
const same = (a: unknown, b: unknown): boolean => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

type Own = Array<BladeLook | null>;

const ownIn = (config: BladeConfig): Own => {
  const { own } = config.otherBlades ?? {};
  return Array.isArray(own) ? own.map((entry) => (isRecord(entry) ? entry : null)) : [];
};

/** One entry stands for all other blades, so it is spread out before one of them changes. */
const spread = (own: Own, count: number): Own =>
  Array.from({ length: Math.max(count, own.length) }, (_, i) => (own.length === 1 ? own[0]! : own[i] ?? null));

/** `own` in its shortest form, back in its design. */
function withOwn<T extends BladeConfig>(design: T, entries: Own): T {
  const own = entries.map((entry) => (entry && (entry.look || entry.start) ? entry : null));
  const { own: _own, editing: _editing, main: _main, ...others } = design.otherBlades ?? {};
  const kept = own.every((entry) => entry === null) ? null : own.every((entry) => same(entry, own[0])) ? own.slice(0, 1) : own;
  const next = { ...design, otherBlades: { ...others, ...(kept && { own: kept }) } };
  if (Object.values(next.otherBlades).every((value) => value === undefined)) delete (next as BladeConfig).otherBlades;
  return next;
}

const wholes = new WeakMap<BladeConfig, BladeConfig>();

/** The design with the main blade's look on top, whichever blade is being edited. */
export function wholeDesign<T extends BladeConfig>(config: T): T {
  const { editing, main } = config.otherBlades ?? {};
  if (editing === undefined && main === undefined) return config;
  let whole = wholes.get(config);
  if (!whole) {
    whole = isRecord(main) && Number.isInteger(editing) && editing! > 0 ? putBack(config, main, editing!) : withOwn(config, ownIn(config));
    wholes.set(config, whole);
  }
  return whole as T;
}

function putBack(config: BladeConfig, main: Look, blade: number): BladeConfig {
  // Each setting in its old place, so that going to a blade and back gives the same text.
  const kept = Object.entries(main).map(([key, value]) => [key, WHOLE.test(key) ? config[key] : value] as const);
  const whole = complete(Object.fromEntries(kept.filter(([, value]) => value !== undefined)), config);
  const own = Array.from({ length: Math.max(blade, ownIn(config).length) }, (_, i) => ownIn(config)[i] ?? null);
  const look = lookIn(config);
  if (own[blade - 1]?.look || !same(look, followed(whole))) own[blade - 1] = { ...own[blade - 1], look };
  return withOwn(whole, own);
}

/** What a blade shows that follows the main one. */
const followed = (whole: BladeConfig): Look => {
  const { color } = whole.otherBlades ?? {};
  return lookIn(color ? { ...whole, baseColor: color } : whole);
};

/** Whether two designs look the same on one blade, whatever they are called and whichever saber they are for. */
export const sameLook = (a: BladeConfig, b: BladeConfig): boolean => same(lookIn(a), lookIn(b));

/** The blade the design's own fields belong to right now. */
export function editedBlade(config: BladeConfig): number {
  const { editing, main } = config.otherBlades ?? {};
  return isRecord(main) && Number.isInteger(editing) && editing! > 0 ? editing! : 0;
}

/** What a blade has for itself, or null when it only follows the main one. */
export function ownLook(config: BladeConfig, blade: number): BladeLook | null {
  const own = ownIn(wholeDesign(config));
  return blade < 1 ? null : (own.length === 1 ? own[0] : own[blade - 1]) ?? null;
}

/** What a blade shows, as the design of a saber with one blade. */
export function designOfBlade<T extends BladeConfig>(config: T, blade: number): T {
  const whole = wholeDesign(config);
  const look = ownLook(whole, blade)?.look;
  const { otherBlades, ...alone } = look ? complete(lookIn(look), whole) : whole;
  const color = blade > 0 && !look && otherBlades?.color;
  return (color ? { ...alone, baseColor: color } : alone) as T;
}

/** When a blade lights up: its own start, or the one for all other blades. */
export function bladeStart(config: BladeConfig, blade: number): BladeStart {
  const { delayMs, afterMain } = ownLook(config, blade)?.start ?? wholeDesign(config).otherBlades ?? {};
  return { ...(delayMs !== undefined && { delayMs }), ...(afterMain !== undefined && { afterMain }) };
}

/**
 * Opens a blade for editing: the design's own fields become its look.
 * `count` is how many other blades this saber has that can look different.
 */
export function editBlade<T extends BladeConfig>(config: T, blade: number, count: number): T {
  const whole = wholeDesign(config);
  if (!(blade > 0 && blade <= count)) return whole;
  const { phase: _phase, phases: _phases, phaseSwitch: _switch, ...look } = designOfBlade(whole, blade);
  const { otherBlades } = whole;
  const main = 'otherBlades' in whole ? { ...whole, otherBlades: undefined } : whole;
  return { ...look, otherBlades: { ...otherBlades, own: spread(ownIn(whole), count), editing: blade, main } } as unknown as T;
}

/** Changes the design as a whole and stays at the blade that is being edited. */
function change<T extends BladeConfig>(config: T, count: number, next: (whole: T) => T): T {
  return editBlade(next(wholeDesign(config)), editedBlade(config), count);
}

/**
 * Gives a blade the look of `from`, or with null lets it follow the main one
 * again. A main blade that takes a look has no phases afterwards.
 */
export function withLook<T extends BladeConfig>(config: T, blade: number, count: number, from: BladeConfig | null): T {
  return change(config, count, (whole) => {
    if (blade < 1) return from ? (complete(lookIn(wholeDesign(from)), whole) as T) : whole;
    const own = spread(ownIn(whole), count);
    const { look: _look, ...rest } = own[blade - 1] ?? {};
    own[blade - 1] = from ? { ...rest, look: lookIn(wholeDesign(from)) } : rest;
    return withOwn(whole, own);
  });
}

/** Every other blade gets the look and the start of this one. */
export function shareLook<T extends BladeConfig>(config: T, blade: number, count: number): T {
  return change(config, count, (whole) => withOwn(whole, Array.from({ length: count }, () => ownLook(whole, blade))));
}

/** Two blades trade looks. When each of them lights up stays as it is. */
export function swapLooks<T extends BladeConfig>(config: T, a: number, b: number, count: number): T {
  return change(config, count, (whole) => {
    if (a < 1 || b < 1) {
      const looks = [designOfBlade(whole, a), designOfBlade(whole, b)] as const;
      return withLook(withLook(whole, a, count, looks[1]), b, count, looks[0]);
    }
    const own = spread(ownIn(whole), count);
    const [first, second] = [own[a - 1]?.look, own[b - 1]?.look];
    own[a - 1] = { ...own[a - 1], look: second };
    own[b - 1] = { ...own[b - 1], look: first };
    return withOwn(whole, own);
  });
}

/** Sets when a blade lights up. With one other blade that is the setting for all of them. */
export function withBladeStart<T extends BladeConfig>(config: T, blade: number, count: number, start: BladeStart): T {
  return change(config, count, (whole) => {
    const own = spread(ownIn(whole), count);
    if (count === 1) {
      const { start: _start, ...rest } = own[0] ?? {};
      own[0] = rest;
      const { delayMs: _delay, afterMain: _after, ...others } = whole.otherBlades ?? {};
      return withOwn({ ...whole, otherBlades: { ...others, ...start } }, own);
    }
    own[blade - 1] = { ...own[blade - 1], start };
    return withOwn(whole, own);
  });
}

/** The color of the blades that follow the main one. Undefined gives them the main blade's. */
export function withOthersColor<T extends BladeConfig>(config: T, count: number, color: RGB | undefined): T {
  return change(config, count, (whole) => withOwn({ ...whole, otherBlades: { ...whole.otherBlades, color } }, ownIn(whole)));
}

/** The looks a saber with this many other blades gets, each as a design of its own. The main blade's is first. */
export function looksOf<T extends BladeConfig>(config: T, others: number): T[] {
  const blades = Array.from({ length: others }, (_, i) => i + 1).filter((blade) => ownLook(config, blade)?.look);
  return [0, ...blades].map((blade) => designOfBlade(config, blade));
}
