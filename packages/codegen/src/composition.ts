// ─── Your own layers and reactions ───
//
// `config.layers` stacks styles and colors on the blade style, each with its
// own place, strength and movement. `config.reactions` are sentences: when
// this happens, do that, here, for this long. Both become ProffieOS layers, so
// the preview (which runs the exported code) shows what the saber does.
//
// Designs also come from share links and files, so nothing here trusts the
// shape of what it reads.

import type { BladeConfig, RGB } from './ASTBuilder.js';
import { airLayer, isAirStyle, type AirDesign } from './air/index.js';
import { reactionLook, REACTION_LOOKS, type ReactionLook } from './effectLooks.js';
import { FULL, int, part, t } from './motionStyles.js';
import { holdThenFade, quietFor } from './timers.js';
import type { StyleNode } from './types.js';

export type LayerMovement = 'none' | 'drift' | 'up' | 'down' | 'tilt' | 'twist' | 'swing' | 'sound';

export interface StyleLayer {
  id: string;
  name?: string;
  /** Hidden layers stay in the design and out of the exported code. */
  hidden?: boolean;
  kind: 'color' | 'style' | 'air';
  color: RGB;
  style?: string;
  /** For 'air', a word or a picture in the air; see air/index.ts. It says itself where on the blade it is. */
  air?: AirDesign;
  /** The other color of words that change color along the way. */
  second?: RGB;
  /** 0-100, how much of what is below it covers. */
  strength: number;
  /** Where it starts and ends, 0 (hilt) to 100 (tip). */
  from: number;
  to: number;
  /** Width of the soft edges, 0-100 % of the blade. */
  softness: number;
  moves?: LayerMovement;
  /** Trips a minute for drift, up and down. */
  speed?: number;
}

export type ReactionTrigger =
  | 'clash' | 'hardClash' | 'clashes' | 'blast' | 'stab' | 'force' | 'ignite'
  | 'swing' | 'still' | 'up' | 'down' | 'level' | 'twist'
  | 'lockup' | 'drag' | 'melt' | 'lightning'
  | 'loud' | 'on' | 'battery' | 'often' | 'random';

export type ReactionAction = 'color' | 'dark' | 'crackle' | 'sparks' | 'flicker' | 'wave' | 'fill' | 'style' | ReactionLook;

export interface Reaction {
  id: string;
  off?: boolean;
  when: ReactionTrigger;
  amount?: number;
  /** The more of it, the stronger, instead of all at once past the limit. */
  gradual?: boolean;
  /** Only while this is also true. */
  while?: ReactionTrigger;
  whileAmount?: number;
  do: ReactionAction;
  color: RGB;
  style?: string;
  /** `new` is another spot each time. The saber can't tell where it was hit. */
  place: 'all' | 'spot' | 'new';
  at: number;
  size: number;
  strength: number;
  holdMs: number;
  fadeMs: number;
}

export interface TriggerInfo {
  id: ReactionTrigger;
  /** Finishes the sentence "When …". */
  label: string;
  /** An event happens at a moment; a state lasts. */
  kind: 'event' | 'state';
  gradual?: true;
  amount?: { label: string; min: number; max: number; default: number; unit: string };
}

export const REACTION_TRIGGERS: readonly TriggerInfo[] = [
  { id: 'clash', label: 'the blade hits something', kind: 'event' },
  { id: 'hardClash', label: 'it hits hard', kind: 'event', amount: { label: 'How hard', min: 5, max: 90, default: 30, unit: '%' } },
  { id: 'clashes', label: 'it has been hit a few times', kind: 'event', amount: { label: 'Every', min: 2, max: 20, default: 3, unit: ' hits' } },
  { id: 'blast', label: 'it blocks a blaster shot', kind: 'event' },
  { id: 'stab', label: 'you stab', kind: 'event' },
  { id: 'force', label: 'you use the Force effect', kind: 'event' },
  { id: 'ignite', label: 'it ignites', kind: 'event' },
  { id: 'swing', label: 'you swing', kind: 'state', gradual: true, amount: { label: 'Swing speed', min: 60, max: 900, default: 300, unit: '°/s' } },
  { id: 'still', label: 'you hold still', kind: 'state', amount: { label: 'For', min: 1, max: 30, default: 3, unit: ' s' } },
  { id: 'up', label: 'it points up', kind: 'state', gradual: true },
  { id: 'down', label: 'it points down', kind: 'state', gradual: true },
  { id: 'level', label: 'it is level', kind: 'state' },
  { id: 'twist', label: 'the hilt is rolled over', kind: 'state', gradual: true },
  { id: 'lockup', label: 'blades are locked', kind: 'state' },
  { id: 'drag', label: 'the tip drags', kind: 'state' },
  { id: 'melt', label: 'it melts through something', kind: 'state' },
  { id: 'lightning', label: 'it blocks lightning', kind: 'state' },
  { id: 'loud', label: 'the sound is loud', kind: 'state', gradual: true, amount: { label: 'How loud', min: 5, max: 95, default: 50, unit: '%' } },
  { id: 'on', label: 'it has been on for a while', kind: 'state', amount: { label: 'For', min: 1, max: 600, default: 10, unit: ' s' } },
  { id: 'battery', label: 'the battery is low', kind: 'state', amount: { label: 'Below', min: 5, max: 90, default: 20, unit: '%' } },
  { id: 'often', label: 'a little time has passed', kind: 'event', amount: { label: 'Times a minute', min: 1, max: 30, default: 6, unit: '' } },
  { id: 'random', label: 'chance decides', kind: 'event', amount: { label: 'How often', min: 1, max: 100, default: 40, unit: '%' } },
];

/**
 * `look`: plays once from start to end, so it has a length instead of staying and fading, and always starts somewhere.
 * `oneSize`: it runs along the whole blade, so a size would do nothing.
 */
export const REACTION_ACTIONS: ReadonlyArray<{
  id: ReactionAction; label: string; color?: true; place?: true; strength?: true; look?: true; oneSize?: true;
}> = [
  { id: 'color', label: 'turn this color', color: true, place: true, strength: true },
  { id: 'crackle', label: 'crackle', color: true, place: true, strength: true },
  { id: 'sparks', label: 'throw sparks', color: true, place: true, strength: true },
  { id: 'flicker', label: 'flicker', color: true, place: true, strength: true },
  { id: 'wave', label: 'send out a wave', color: true, place: true },
  { id: 'fill', label: 'fill up from the hilt', color: true, strength: true },
  { id: 'style', label: 'become another style', color: true, place: true, strength: true },
  { id: 'dark', label: 'go dark', place: true, strength: true },
  { id: 'crack', label: 'crack and heal', color: true, place: true, look: true },
  { id: 'rings', label: 'ripple like water', color: true, place: true, look: true },
  { id: 'shards', label: 'throw glowing pieces', color: true, place: true, look: true },
  { id: 'bounce', label: 'bounce a bolt between hilt and tip', color: true, place: true, look: true, oneSize: true },
  { id: 'bell', label: 'ring like a bell', color: true, strength: true, look: true },
  { id: 'freeze', label: 'freeze over', color: true, place: true, look: true },
  { id: 'implode', label: 'pull the light in, then burst', color: true, place: true, look: true, oneSize: true },
  { id: 'drops', label: 'let molten drops run down', color: true, place: true, look: true, oneSize: true },
];

export const MAX_LAYERS = 8;
export const MAX_REACTIONS = 12;

type BuildStyle = (config: BladeConfig) => StyleNode;

// ─── Reading ───

const num = (value: unknown, whenUnset: number, min: number, max: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : whenUnset;

function rgb(value: unknown): RGB {
  const c = (value ?? {}) as Partial<RGB>;
  const channel = (x: unknown) => Math.round(num(x, 255, 0, 255));
  return { r: channel(c.r), g: channel(c.g), b: channel(c.b) };
}

function list<T>(value: unknown, max: number): Array<Partial<T>> {
  if (!Array.isArray(value)) return [];
  return value.filter((x) => typeof x === 'object' && x !== null).slice(0, max) as Array<Partial<T>>;
}

const mult = (factors: Array<StyleNode | null>): StyleNode => {
  const real = factors.filter((f): f is StyleNode => f !== null);
  // ProffieOS's Mult takes two.
  return real.length === 0 ? part(1) : real.reduceRight((rest, f) => t('Mult', f, rest));
};

const strengthOf = (value: unknown): StyleNode | null => {
  const k = num(value, 100, 0, 100) / 100;
  return k === 1 ? null : part(k);
};

const greater = (f: StyleNode, limit: StyleNode) => t('IsGreaterThan', f, limit);

// ─── Layers ───

/** Shows between two places, with soft edges. Null means the whole blade. */
function zone(from: number, to: number, softness: number): StyleNode | null {
  const edge = Math.max(0.01, softness);
  if (from <= 0 && to >= 1) return null;
  return mult([
    from > 0 ? t('SmoothStep', part(from), part(edge)) : null,
    to < 1 ? t('SmoothStep', part(to), part(-edge)) : null,
  ]);
}

function movingCenter(moves: unknown, speed: number, width: number): StyleNode | null {
  switch (moves) {
    case 'drift': return t('Sin', int(speed));
    // Starts and ends just off the blade, so it never pops in or out.
    case 'up': return t('Saw', int(speed), part(-width / 2), part(1 + width / 2));
    case 'down': return t('Saw', int(speed), part(1 + width / 2), part(-width / 2));
    case 'tilt': return t('BladeAngle');
    case 'twist': return t('TwistAngle', 1);
    case 'swing': return t('HoldPeakF', t('SwingSpeed', 400), int(50), int(FULL * 1.5));
    case 'sound': return t('HoldPeakF', t('NoisySoundLevelCompat'), int(0), int(FULL * 3));
    default: return null;
  }
}

const lighter = ({ r, g, b }: RGB): RGB => ({ r: (r + 255) >> 1, g: (g + 255) >> 1, b: (b + 255) >> 1 });

/** Words over whatever is below them. */
const airOver = (config: BladeConfig, air: unknown, color: RGB, second: RGB, buildStyle: BuildStyle): StyleNode | null =>
  airLayer(air, { first: color, second, style: (style) => buildStyle({ ...config, style, baseColor: color }) });

export function customLayers(config: BladeConfig, buildStyle: BuildStyle): StyleNode[] {
  return list<StyleLayer>(config.layers, MAX_LAYERS).flatMap((layer) => {
    if (layer.hidden || num(layer.strength, 100, 0, 100) === 0) return [];
    if (layer.kind === 'air' || (layer.kind === 'style' && isAirStyle(layer.style))) {
      const color = rgb(layer.color);
      const words = airOver(config, layer.air ?? config.air, color, layer.second ? rgb(layer.second) : lighter(color), buildStyle);
      const strength = strengthOf(layer.strength);
      return words ? [strength ? t('AlphaL', words, strength) : words] : [];
    }
    const a = num(layer.from, 0, 0, 100) / 100;
    const b = num(layer.to, 100, 0, 100) / 100;
    const from = Math.min(a, b);
    const to = Math.max(a, b);
    if (to - from < 0.01) return [];
    const color = rgb(layer.color);
    const what = layer.kind === 'style' && typeof layer.style === 'string'
      ? buildStyle({ ...config, style: layer.style, baseColor: color })
      : color;
    const width = to - from;
    const center = movingCenter(layer.moves, Math.round(num(layer.speed, 12, 1, 120)), width);
    const where = center ? t('Bump', center, part(width)) : zone(from, to, num(layer.softness, 10, 0, 100) / 100);
    return [t('AlphaL', what, mult([where, strengthOf(layer.strength)]))];
  });
}

// ─── Reactions ───

const infoOf = (id: unknown) => REACTION_TRIGGERS.find((x) => x.id === id);

const EVENTS: Partial<Record<ReactionTrigger, string>> = {
  clash: 'EFFECT_CLASH', hardClash: 'EFFECT_CLASH', clashes: 'EFFECT_CLASH', blast: 'EFFECT_BLAST',
  stab: 'EFFECT_STAB', force: 'EFFECT_FORCE', ignite: 'EFFECT_IGNITION',
};

const LOCKUPS: Partial<Record<ReactionTrigger, string>> = {
  lockup: 'SaberBase::LOCKUP_NORMAL', drag: 'SaberBase::LOCKUP_DRAG',
  melt: 'SaberBase::LOCKUP_MELT', lightning: 'SaberBase::LOCKUP_LIGHTNING_BLOCK',
};

/** Full for one frame when it happens. */
export function eventPulse(when: ReactionTrigger, amount: number): StyleNode {
  const pulse = t('EffectPulseF', EVENTS[when] ?? 'EFFECT_CLASH');
  switch (when) {
    case 'hardClash':
      return t('Mult', pulse, greater(t('ClashImpactF', 200, 1600), part(amount / 100)));
    case 'clashes': // the count is back at zero on every nth hit
      return t('Mult', pulse, t('IsLessThan', t('EffectIncrementF', 'EFFECT_CLASH', int(amount), int(1)), int(1)));
    case 'often':
      return t('ThresholdPulseF', t('Saw', int(amount)), part(0.5));
    case 'random':
      return t('ThresholdPulseF', t('SlowNoise', int(500 + amount * 40)), part(0.8));
    default:
      return pulse;
  }
}

/** Full for as long as it is true. */
function stateOf(when: ReactionTrigger, amount: number): StyleNode {
  switch (when) {
    case 'swing': return greater(t('SwingSpeed', amount), part(0.99));
    case 'still': return quietFor(greater(t('SwingSpeed', 100), part(0.3)), amount * 1000);
    // 0 is straight down, 1 straight up. A sixth of that is 30 degrees.
    case 'up': return greater(t('BladeAngle'), part(5 / 6));
    case 'down': return t('IsLessThan', t('BladeAngle'), part(1 / 6));
    case 'level': return t('IsBetween', t('BladeAngle'), part(0.4), part(0.6));
    case 'twist': return greater(t('TwistAngle', 1), part(0.7));
    case 'loud': return greater(t('NoisySoundLevelCompat'), part(amount / 100));
    // Not `TimeSinceEffect<EFFECT_IGNITION>`: ProffieOS 7.12 makes a new detector
    // for it on every call and can miss the ignition. This stays full for an hour.
    case 'on': return t('Trigger', 'EFFECT_IGNITION', int(1), int(3_600_000), int(1), int(amount * 1000));
    case 'battery': return t('IsLessThan', t('BatteryLevel'), part(amount / 100));
    default: return t('LockupPulseF', LOCKUPS[when] ?? 'SaberBase::LOCKUP_NORMAL');
  }
}

/** Grows with it. */
function gradualState(when: ReactionTrigger, amount: number): StyleNode {
  switch (when) {
    case 'swing': return t('SwingSpeed', amount);
    case 'up': return t('BladeAngle', FULL / 2, FULL);
    case 'down': return t('Scale', t('BladeAngle', 0, FULL / 2), part(1), int(0));
    case 'twist': return t('TwistAngle', 1);
    case 'loud': return t('NoisySoundLevelCompat');
    default: return stateOf(when, amount);
  }
}

export const amountOf = (info: Pick<TriggerInfo, 'amount'>, value: unknown): number =>
  info.amount ? Math.round(num(value, info.amount.default, info.amount.min, info.amount.max)) : 0;

const isLook = (id: ReactionAction): id is ReactionLook => id in REACTION_LOOKS;

function reactionLayer(config: BladeConfig, r: Partial<Reaction>, buildStyle: BuildStyle): StyleNode[] {
  const info = infoOf(r.when);
  const action = REACTION_ACTIONS.find((a) => a.id === r.do);
  const force = action?.look && !action.strength ? 100 : num(r.strength, 100, 0, 100);
  if (!info || !action || r.off || force === 0) return [];

  const amount = amountOf(info, r.amount);
  const gate = infoOf(r.while);
  const only = gate && gate.kind === 'state' ? stateOf(gate.id, amountOf(gate, r.whileAmount)) : null;
  const gradual = r.gradual === true && info.gradual === true && action.id !== 'wave' && !isLook(action.id);
  const trigger = info.kind === 'event' ? eventPulse(info.id, amount) : gradual ? gradualState(info.id, amount) : stateOf(info.id, amount);
  const happens = mult([trigger, only]);

  const hold = Math.round(num(r.holdMs, 200, 0, 60000));
  const fade = Math.round(num(r.fadeMs, 400, 10, 60000));
  const color = rgb(r.color);
  const pulse = info.kind === 'event' ? happens : t('ThresholdPulseF', happens, part(0.5));
  // Not EffectPosition<EFFECT_…>: it compares with memory it never set, so the
  // spot can jump to the hilt (functions/effect_position.h in ProffieOS 7.12).
  const at = r.place === 'new'
    ? t('Scale', t('IncrementModuloF', pulse, int(FULL), int(20251)), part(0.1), part(0.9))
    : part(num(r.at, 50, 0, 100) / 100);
  const size = num(r.size, 40, 5, 100) / 100;

  if (action.id === 'wave') {
    // ProffieOS counts wave sizes backwards: 100 is about a fifth of the blade.
    const waveSize = Math.max(20, Math.min(400, 20 / size));
    return [t('TransitionPulseL', t('TrWaveX', color, int(fade), int(waveSize), int(Math.max(50, hold)), r.place === 'all' ? int(0) : at), pulse)];
  }
  if (isLook(action.id)) {
    return reactionLook(action.id, pulse, color, r.place === 'all' ? part(0.5) : at, part(force / 100), size * 100, hold + fade);
  }

  // Jumps up at once, stays, then fades: units per second, so a full fade takes `fade`.
  const level = gradual ? t('HoldPeakF', happens, int(hold), int((FULL * 1000) / fade)) : holdThenFade(happens, hold, fade);
  const strength = strengthOf(r.strength);
  if (action.id === 'fill') {
    return [t('AlphaL', color, mult([t('SmoothStep', t('Scale', level, part(-0.08), part(1.08)), part(-0.14)), strength]))];
  }
  const where = r.place === 'spot' || r.place === 'new' ? t('Bump', at, part(size)) : null;
  const texture =
    action.id === 'crackle' ? t('BrownNoiseF', int(6000))
    : action.id === 'sparks' ? t('SparkleF', 700, 1500)
    : action.id === 'flicker' ? t('RandomF')
    : null;
  const what =
    action.id === 'dark' ? 'Black'
    : action.id === 'style' && isAirStyle(r.style) ? airOver(config, config.air, color, lighter(color), buildStyle) ?? color
    : action.id === 'style' && typeof r.style === 'string' ? buildStyle({ ...config, style: r.style, baseColor: color })
    : color;
  return [t('AlphaL', what, mult([level, where, texture, strength]))];
}

export function reactionLayers(config: BladeConfig, buildStyle: BuildStyle): StyleNode[] {
  return list<Reaction>(config.reactions, MAX_REACTIONS)
    .flatMap((r) => reactionLayer(config, r, buildStyle));
}
