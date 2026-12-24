// ─── Timers that start again ───
//
// `HoldPeakF` starts its hold only at a value higher than the one it has. While
// something stays true, or happens again during the hold, the hold runs on from
// the first time, so afterwards an unknown part of it is left. These hold for
// 0 ms and start higher instead: falling takes the time, and every frame that
// `on` is true starts over.
//
// `on` must be 0 or full. `IntSelect` takes the remainder: full % 3 is 2.

import { FULL, int, t } from './motionStyles.js';
import type { StyleNode } from './types.js';

const jumpTo = (on: StyleNode, value: number) => t('IntSelect', on, 0, 0, Math.min(2 ** 31 - 1, value));

/** Millionths of a second left of `ms` since `on` was last true, or less than 1. */
const timeLeft = (on: StyleNode, ms: number) => t('HoldPeakF', jumpTo(on, ms * 1000), int(0), int(1e6));

/** Full when `on` hasn't been true for `ms`. */
export const quietFor = (on: StyleNode, ms: number): StyleNode => t('IsLessThan', timeLeft(on, ms), int(1));

/** Full until `holdMs` after `on` was last true, then falls to nothing in `fadeMs`. */
export function holdThenFade(on: StyleNode, holdMs: number, fadeMs: number): StyleNode {
  const perSecond = int((FULL * 1000) / fadeMs);
  if (holdMs <= 0) return t('HoldPeakF', on, int(0), perSecond);
  return t('ClampF', t('HoldPeakF', jumpTo(on, FULL * (1 + holdMs / fadeMs)), int(0), perSecond), 0, FULL);
}
