// ─── Building blocks for ignitions and retractions ───
//
// What `InOutTrL` does with them: an ignition goes from black to a clear
// layer (the blade shows through), a retraction from clear to black. So
// "clear" is the lit blade, and `AlphaL<Black, F>` is the blade darkened where
// F says so.
//
// Lengths are always written so that `soundMatch.ts` can stretch them.

import { FULL, int, part, t } from './motionStyles.js';
import type { StyleNode } from './types.js';

export type Arg = Parameters<typeof t>[1];

/** Whole milliseconds, never zero: ProffieOS divides by some of these. */
export const time = (ms: number): StyleNode => int(Math.max(1, Math.round(ms)));

/** Longer than any ignition: things that stay where they are. */
export const FOREVER_MS = 1_000_000;
/** A ramp that must stay up. `Trigger` counts in microseconds, 32 bits. */
export const HOLD_MS = 600_000;

export const HILT = int(0);
export const TIP = part(1);
export const MIDDLE = part(0.5);

export const DARK = 'Black';
/** The blade as it is: nothing on top of it. */
export const BLADE = t('AlphaL', 'Black', int(0));

export const darkWhere = (f: StyleNode): StyleNode => t('AlphaL', 'Black', f);
/** The opposite: only what F covers is lit. F must stay within 0 to 32768. */
export const litWhere = (f: StyleNode): StyleNode => darkWhere(t('Scale', f, part(1), int(0)));
/** The whole blade at `level` (0-1) of its brightness. */
export const dimmed = (level: number): StyleNode => darkWhere(part(1 - level));
/** Lit from the hilt up to `position`. */
export const litTo = (position: StyleNode): StyleNode => darkWhere(t('SmoothStep', position, int(0)));

/** Speeds up on the way: x^power. Below 1 it starts fast and slows down. */
export const speedsUp = (ms: StyleNode, power: number): StyleNode => t('BendTimePowX', ms, part(power));
/** Slows down on the way: 1 - (1 - x)^power. */
export const slowsDown = (ms: StyleNode, power: number): StyleNode => t('BendTimePowInvX', ms, part(power));
/** Runs backwards, for a glow that builds up instead of fading. */
export const backwards = (ms: StyleNode): StyleNode => t('ReverseTimeX', ms);

/** `yes` while `condition` holds, else `no`, as an index for TrSelect. */
export const pick = (condition: StyleNode): StyleNode => t('Scale', condition, int(0), int(1));

/** A glow that stays in one place and fades, or grows when run backwards. */
export const glow = (color: Arg, ms: StyleNode, position: StyleNode, size: number): StyleNode =>
  t('TrWaveX', color, ms, int(size), int(FOREVER_MS), position);

/** A ring that starts at `position` and crosses a whole blade in `crossing`. */
export const ring = (color: Arg, fade: StyleNode, size: number, crossing: StyleNode, position: StyleNode): StyleNode =>
  t('TrWaveX', color, fade, int(size), crossing, position);

/** Where the end of the blade moves next. `at` and `takes` in ms, `to` 0-1. */
export interface Move {
  at: number;
  takes: number;
  to: number;
}

export type OnOffEffect = 'EFFECT_IGNITION' | 'EFFECT_RETRACTION';

/** Rises from 0 to 32768 in `ms`, `at` ms after the effect, and stays there. */
export const progress = (effect: OnOffEffect, ms: number, at = 0): StyleNode =>
  t('Trigger', effect, time(ms), int(HOLD_MS), int(0), int(Math.max(0, Math.round(at))));

/** A place that starts at `from` and makes these moves, as 0 to 32768. */
export function travel(effect: OnOffEffect, from: number, moves: readonly Move[]): StyleNode {
  let last = from;
  const ramps = moves.flatMap(({ at, takes, to }) => {
    const change = Math.round((to - last) * FULL);
    last = to;
    if (change === 0) return [];
    // A delay of 0 is fine here, a ramp of 0 is not.
    return [t('Scale', progress(effect, takes, at), int(0), int(change))];
  });
  const start = int(from * FULL);
  return ramps.length === 0 ? start : t('Sum', start, ...ramps);
}

/** The blade lit from the hilt to an end that moves. */
export const movingEnd = (effect: OnOffEffect, from: number, moves: readonly Move[]): StyleNode =>
  litTo(travel(effect, from, moves));
