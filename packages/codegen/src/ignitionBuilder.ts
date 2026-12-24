// ─── Your own ignition and retraction ───
//
// `config.ignitionSteps` and `config.retractionSteps` are small timelines:
// steps that start and end somewhere between 0 and 100 % of the ignition (or
// retraction) time, and may overlap. They count when `config.ignition` (or
// `retraction`, or an up/down choice) is 'built', so trying a preset doesn't
// lose them.
//
// Steps that light the blade (or put it out) become one transition for
// `InOutTrL`. Flashes, sparks and the like are layers above it, so they show
// on the dark part of the blade too.
//
// Designs also come from share links and files, so nothing here trusts the
// shape of what it reads.

import type { BladeConfig, RGB } from './ASTBuilder.js';
import {
  backwards, darkWhere, glow, HILT, MIDDLE, movingEnd, ring, slowsDown, speedsUp, time, TIP,
} from './lightTransitions.js';
import { int, t } from './motionStyles.js';
import type { StyleNode } from './types.js';

export type StepKind =
  | 'wipe' | 'fade' | 'slide'
  | 'flash' | 'fill' | 'wave' | 'glow' | 'sparks' | 'flicker' | 'pause';
export type StepPlace = 'hilt' | 'tip' | 'center' | 'ends';
export type StepPace = 'even' | 'faster' | 'slower';

export interface IgnitionStep {
  id: string;
  kind: StepKind;
  /** When it starts and how long it takes, in % of the whole time. */
  start: number;
  length: number;
  from?: StepPlace;
  pace?: StepPace;
  /** Slide: where the end of the blade stops, 0 (hilt) to 100 (tip). */
  to?: number;
  color?: RGB;
}

export interface StepInfo {
  id: StepKind;
  label: string;
  /** Lights the blade, or puts it out. The others only decorate. */
  lights?: true;
  from?: true;
  pace?: true;
  to?: true;
  color?: true;
}

export const IGNITION_STEPS: readonly StepInfo[] = [
  { id: 'wipe', label: 'Wipe', lights: true, from: true, pace: true },
  { id: 'fade', label: 'Fade', lights: true, pace: true },
  { id: 'slide', label: 'Slide', lights: true, to: true },
  { id: 'flash', label: 'Color flash', color: true },
  { id: 'fill', label: 'Color fill', color: true, from: true },
  { id: 'wave', label: 'Wave', color: true, from: true },
  { id: 'glow', label: 'Charging glow', color: true, from: true },
  { id: 'sparks', label: 'Sparks', color: true },
  { id: 'flicker', label: 'Flicker' },
  { id: 'pause', label: 'Pause' },
];

/** The value of `config.ignition` / `config.retraction` that uses the steps. */
export const BUILT = 'built';
export const MAX_STEPS = 10;
/** In % of the whole time. */
export const SHORTEST_STEP = 2;

const PLACES: readonly StepPlace[] = ['hilt', 'tip', 'center', 'ends'];
const PACES: readonly StepPace[] = ['even', 'faster', 'slower'];
const WHITE: RGB = { r: 255, g: 255, b: 255 };

// ─── Reading ───

const num = (value: unknown, whenUnset: number, min: number, max: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : whenUnset;

function rgb(value: unknown): RGB {
  if (typeof value !== 'object' || value === null) return WHITE;
  const c = value as Partial<RGB>;
  const channel = (x: unknown) => Math.round(num(x, 255, 0, 255));
  return { r: channel(c.r), g: channel(c.g), b: channel(c.b) };
}

/** The steps of a design, in order, with everything out of range put right. */
export function readSteps(value: unknown): Required<IgnitionStep>[] {
  if (!Array.isArray(value)) return [];
  const used = new Set<string>();
  return value
    .filter((x): x is Partial<IgnitionStep> => typeof x === 'object' && x !== null
      && IGNITION_STEPS.some((s) => s.id === (x as Partial<IgnitionStep>).kind))
    .slice(0, MAX_STEPS)
    .map((s, i) => {
      const start = num(s.start, 0, 0, 100 - SHORTEST_STEP);
      let id = typeof s.id === 'string' && s.id ? s.id : `step-${i + 1}`;
      while (used.has(id)) id += '-2';
      used.add(id);
      return {
        id,
        kind: s.kind!,
        start,
        length: num(s.length, 100 - start, SHORTEST_STEP, 100 - start),
        from: PLACES.includes(s.from!) ? s.from! : 'hilt',
        pace: PACES.includes(s.pace!) ? s.pace! : 'even',
        to: num(s.to, 100, 0, 100),
        color: rgb(s.color),
      };
    })
    .sort((a, b) => a.start - b.start);
}

// ─── Exporting ───

type Direction = 'ignition' | 'retraction';
type Step = Required<IgnitionStep>;

const paced = (ms: StyleNode, pace: StepPace) =>
  (pace === 'faster' ? speedsUp(ms, 2.2) : pace === 'slower' ? slowsDown(ms, 2.2) : ms);

const WIPES: Record<StepPlace, string> = {
  hilt: 'TrWipeX', tip: 'TrWipeInX', center: 'TrCenterWipeX', ends: 'TrCenterWipeInX',
};
const POINTS: Record<StepPlace, StyleNode[]> = {
  hilt: [HILT], tip: [TIP], center: [MIDDLE], ends: [HILT, TIP],
};

const join = (all: StyleNode[]) => (all.length === 1 ? all[0]! : t('TrJoin', ...all));
/** Starts `at` ms in. Until then what is below stays as it is. */
const after = (at: number, ...parts: Parameters<typeof t>[1][]) =>
  t('TrConcat', ...(at >= 1 ? [t('TrDelayX', time(at))] : []), ...parts);

/** At full strength until just before its end. */
const steady = (color: StyleNode, ms: number) => glow(color, speedsUp(time(ms), 8), HILT, 1);

function decoration(step: Step, ms: number): StyleNode | null {
  const [at, takes] = [(step.start / 100) * ms, (step.length / 100) * ms];
  const { color, from } = step;
  const everyPoint = (make: (p: StyleNode) => StyleNode) => join(POINTS[from].map(make));
  // From the middle or both ends there is only half a blade to cross.
  const crossing = time(takes * (from === 'hilt' || from === 'tip' ? 1 : 2));
  switch (step.kind) {
    case 'flash': return after(at, 'TrInstant', color, t('TrFadeX', time(takes)));
    case 'fill': return after(at, t(WIPES[from], time(takes * 0.6)), color, t('TrFadeX', time(takes * 0.4)));
    case 'wave': return after(at, everyPoint((p) => ring(color, speedsUp(time(takes), 5), 170, crossing, p)));
    case 'glow': return after(at, everyPoint((p) => glow(color, backwards(time(takes)), p, 110)));
    case 'sparks': return after(at, steady(t('AlphaL', color, t('SparkleF')), takes));
    case 'flicker': return after(at, steady(darkWhere(t('RandomF')), takes));
    default: return null;
  }
}

export interface BuiltTransition {
  transition: StyleNode;
  /** Layers that go above `InOutTrL`. */
  layers: StyleNode[];
}

/** The steps as ProffieOS code, or null when there are none to use. */
export function buildSteps(value: unknown, direction: Direction, ms: number): BuiltTransition | null {
  const steps = readSteps(value);
  if (steps.length === 0) return null;
  const effect = direction === 'ignition' ? 'EFFECT_IGNITION' : 'EFFECT_RETRACTION';
  const at = (percent: number) => (percent / 100) * ms;
  const endOf = (list: Step[]) => at(Math.max(...list.map((s) => s.start + s.length)));

  const lights = steps.filter((s) => s.kind === 'wipe' || s.kind === 'fade');
  const slides = steps.filter((s) => s.kind === 'slide');
  const reveal: StyleNode[] = [];
  // First in the join: it decides everything, and wipes are added to it.
  if (slides.length > 0) {
    const end = movingEnd(effect, direction === 'ignition' ? 0 : 1,
      slides.map((s) => ({ at: at(s.start), takes: at(s.length), to: s.to / 100 })));
    reveal.push(t('TrConcat', 'TrInstant', end, t('TrDelayX', time(endOf([...slides, ...lights])))));
  }
  for (const s of lights) {
    const length = paced(time(at(s.length)), s.pace);
    const own = t(s.kind === 'fade' ? 'TrFadeX' : WIPES[s.from], length);
    reveal.push(at(s.start) >= 1 ? after(at(s.start), own) : own);
  }
  // Waits for the last step. With nothing to light the blade, it comes on (or
  // goes out) then; on the way out it keeps the saber awake for late sparks.
  const last = endOf(steps);
  if (reveal.length === 0 || last > endOf([...lights, ...slides]) + 1) reveal.push(t('TrDelayX', time(last)));

  const layers = steps.flatMap((s) => {
    const own = decoration(s, ms);
    return own ? [{ ...t('TransitionEffectL', own, effect), editRole: null }] : [];
  });
  return { transition: join(reveal), layers };
}

/** Which direction uses the steps, given the design's choices. */
export const usesSteps = (config: BladeConfig, direction: Direction): boolean => {
  const own = direction === 'ignition'
    ? [config.ignitionUp, config.ignitionDown, config.ignition]
    : [config.retractionUp, config.retractionDown, config.retraction];
  const chosen = config.dualModeIgnition && (own[0] || own[1]) ? [own[0] ?? own[2], own[1] ?? own[2]] : [own[2]];
  return chosen.includes(BUILT);
};

/** `part` of a layer list for one position of the hilt only. */
export const onlyWhen = (layers: StyleNode[], selector: StyleNode, index: 0 | 1): StyleNode[] =>
  layers.map((layer) => {
    const [own, ...rest] = layer.args as [StyleNode, ...StyleNode[]];
    const nothing = t('TrDelayX', int(1));
    return { ...layer, args: [t('TrSelect', selector, ...(index === 0 ? [own, nothing] : [nothing, own])), ...rest] };
  });

