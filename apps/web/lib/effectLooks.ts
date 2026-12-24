import {
  chosenLook, DEFAULT_DRAG_COLOR, DEFAULT_FORCE_COLOR, DEFAULT_LIGHTNING_COLOR, DEFAULT_MELT_COLOR, DEFAULT_SWING_COLOR,
  lookSettings, type LookEffect,
} from '@kyberstation/codegen';
import type { BladeConfig, RGB } from '@kyberstation/engine';

type ColorKey =
  | 'clashColor' | 'blastColor' | 'lockupColor' | 'dragColor' | 'meltColor' | 'lightningColor' | 'forceColor' | 'swingLookColor';

/** The setting that holds each effect's color, and what the saber uses while it is empty. */
export const LOOK_COLORS: Readonly<Record<LookEffect, { key: ColorKey; fallback?: RGB }>> = {
  clash: { key: 'clashColor' },
  blast: { key: 'blastColor' },
  stab: { key: 'clashColor' },
  force: { key: 'forceColor', fallback: DEFAULT_FORCE_COLOR },
  lockup: { key: 'lockupColor' },
  drag: { key: 'dragColor', fallback: DEFAULT_DRAG_COLOR },
  melt: { key: 'meltColor', fallback: DEFAULT_MELT_COLOR },
  lightning: { key: 'lightningColor', fallback: DEFAULT_LIGHTNING_COLOR },
  swing: { key: 'swingLookColor', fallback: DEFAULT_SWING_COLOR },
};

export const colorOf = (config: BladeConfig, effect: LookEffect): RGB => {
  const { key, fallback } = LOOK_COLORS[effect];
  return config[key] ?? fallback ?? { r: 255, g: 255, b: 255 };
};

const without = <T extends object>(all: T | undefined, key: string): T | undefined => {
  const left = Object.fromEntries(Object.entries(all ?? {}).filter(([k]) => k !== key));
  return Object.keys(left).length > 0 ? (left as T) : undefined;
};

function put(config: BladeConfig, change: Partial<Pick<BladeConfig, 'effectLooks' | 'effectLookSettings'>>): BladeConfig {
  const next = { ...config, ...change };
  if (!next.effectLooks) delete next.effectLooks;
  if (!next.effectLookSettings) delete next.effectLookSettings;
  return next;
}

/** Chooses a look, or the plain effect (null). Its sliders start at rest. */
export function withLook(config: BladeConfig, effect: LookEffect, id: string | null): BladeConfig {
  if ((chosenLook(config, effect)?.id ?? null) === id) return config;
  return put(config, {
    effectLooks: id === null ? without(config.effectLooks, effect) : { ...config.effectLooks, [effect]: id },
    effectLookSettings: without(config.effectLookSettings, effect),
  });
}

export function withLookSetting(config: BladeConfig, effect: LookEffect, slider: string, value: number): BladeConfig {
  return put(config, {
    effectLookSettings: { ...config.effectLookSettings, [effect]: { ...config.effectLookSettings?.[effect], [slider]: value } },
  });
}

// ─── Trying one ───

export interface LookMove { swing?: number; angle?: number; twist?: number }

/** What to do to the preview blade: things that happen, by time in ms. */
export interface LookTryout {
  /** When to set the effect off. Empty for a swing. */
  hits: number[];
  /** When to let go, for an effect that is held. */
  releaseAt?: number;
  /** How to move the blade, and when. It goes back to rest at the end. */
  moves: Array<{ at: number; move: LookMove }>;
  ms: number;
}

const HELD: ReadonlySet<LookEffect> = new Set<LookEffect>(['lockup', 'drag', 'melt', 'lightning']);
const HOLD_MS = 2500;
/** Between hits, for looks that count them. */
const GAP_MS = 350;

/** Moves that show what a look answers to, from the start (0) to the end (1) of the hold. */
const HOLD_MOVES: Readonly<Record<string, ReadonlyArray<[number, LookMove]>>> = {
  'lockup/grinder': [[0.5, { swing: 40 }]],
  'lockup/struggle': [[0, { angle: 20 }], [0.5, { angle: 90 }]],
  'drag/flyingSparks': [[0.4, { swing: 40 }]],
  'drag/chatter': [[0.5, { swing: 30 }]],
  'melt/drip': [[0.5, { angle: 0 }]],
  'melt/forge': [[0.7, { twist: 100 }]],
  'lightning/crawl': [[0.6, { angle: 100 }]],
};

/** Plays the chosen look the way it is meant: held until it is full, or hit until it is. */
export function lookTryout(config: BladeConfig, effect: LookEffect): LookTryout {
  const look = chosenLook(config, effect);
  const s = look ? lookSettings(look, config.effectLookSettings?.[effect]) : {};
  if (effect === 'swing') return { hits: [], moves: [{ at: 0, move: { swing: 100 } }], ms: 700 };
  if (HELD.has(effect)) {
    const hold = Math.max(look ? HOLD_MS : 1500, (s.build ?? 0) * 1000 + 1200);
    const moves = HOLD_MOVES[`${effect}/${look?.id}`] ?? [];
    return { hits: [0], releaseAt: hold, moves: moves.map(([at, move]) => ({ at: at * hold, move })), ms: hold };
  }
  if (look?.id === 'stasis') return { hits: [0], moves: [{ at: 1800, move: { swing: 100 } }], ms: 2500 };
  if (look?.id === 'runoff') return { hits: [0], moves: [{ at: 0, move: { angle: 10 } }], ms: s.length ?? 2000 };
  const count = Math.round(s.hits ?? s.shots ?? 1);
  const hits = Array.from({ length: count }, (_, i) => i * GAP_MS);
  return { hits, moves: [], ms: hits[count - 1]! };
}
