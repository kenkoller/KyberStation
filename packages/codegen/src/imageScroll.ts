// ─── A picture that passes over the blade, for photos with a long exposure ───
//
// The saber steps through the picture's columns: `ColorSelect` picks the column
// by the time since ignition, and each column is a `Gradient` from hilt to tip.
// All of it sits in a layer that the ignition starts, because there
// `TimeSinceEffect<>` knows its effect. `TimeSinceEffect<EFFECT_IGNITION>`
// compares with memory it never set, so it can miss the start.
// Every color is a piece of code on the saber, so the picture is reduced first.

import type { BladeConfig, RGB } from './ASTBuilder.js';
import { FOREVER_MS } from './lightTransitions.js';
import { int, t } from './motionStyles.js';
import type { StyleNode } from './types.js';

/** What a saber shows of a picture: steps in time, colors along the blade. */
export const IMAGE_COLUMNS = 24;
export const IMAGE_ROWS = 16;

const MIN_SPEED = 1;

interface Picture {
  data: ArrayLike<number>;
  width: number;
  height: number;
}

/** The design's picture. A saved design holds its bytes as a list or as `{"0": …}`. */
export function pictureOf(config: BladeConfig): Picture | null {
  const { imageData: data, imageWidth: width, imageHeight: height } = config;
  if (typeof data !== 'object' || data === null) return null;
  if (typeof width !== 'number' || typeof height !== 'number' || !(width >= 1) || !(height >= 1)) return null;
  return { data: data as ArrayLike<number>, width: Math.floor(width), height: Math.floor(height) };
}

/** Average color of the part of the picture between two columns and two rows. */
function average({ data, width, height }: Picture, x0: number, x1: number, y0: number, y1: number): RGB {
  const [left, bottom] = [Math.floor(x0), Math.floor(y0)];
  const right = Math.min(width, Math.max(left + 1, Math.ceil(x1)));
  const top = Math.min(height, Math.max(bottom + 1, Math.ceil(y1)));
  const sum = [0, 0, 0];
  for (let y = bottom; y < top; y++) {
    for (let x = left; x < right; x++) {
      for (let c = 0; c < 3; c++) sum[c] += data[(y * width + x) * 3 + c] ?? 0;
    }
  }
  const n = Math.max(1, (right - left) * (top - bottom));
  return { r: Math.round(sum[0] / n), g: Math.round(sum[1] / n), b: Math.round(sum[2] / n) };
}

/** The picture above its resting column, or null without a picture. */
export function imageScroll(config: BladeConfig): StyleNode | null {
  const picture = pictureOf(config);
  if (!picture) return null;
  const columns = Math.min(IMAGE_COLUMNS, picture.width);
  const rows = Math.max(2, Math.min(IMAGE_ROWS, picture.height));
  const { scrollDirection: direction, scrollRepeatMode: repeat } = config;
  const speed = typeof config.scrollSpeed === 'number' && config.scrollSpeed >= MIN_SPEED ? config.scrollSpeed : 30;

  // `step` columns after the start, as in the engine's ImageScrollStyle.
  const column = (step: number): StyleNode => {
    const colors = Array.from({ length: rows }, (_, row) => {
      const backwards = direction === 'right-to-left' || (direction === 'bidirectional' && row >= rows / 2);
      const x = backwards ? columns - 1 - step : step;
      return average(picture,
        (x * picture.width) / columns, ((x + 1) * picture.width) / columns,
        (row * picture.height) / rows, ((row + 1) * picture.height) / rows);
    });
    return t('Gradient', ...colors);
  };

  const forward = Array.from({ length: columns }, (_, step) => column(step));
  if (columns === 1) return forward[0];
  const shown = repeat === 'pingpong' ? [...forward, ...forward.slice(1, -1).reverse()] : forward;
  const ms = Math.max(1, Math.round((picture.width * 1000) / speed / columns));
  // ColorSelect starts over by itself after the last color.
  const passing = t('ColorSelect', t('Divide', t('TimeSinceEffect'), int(ms)), 'TrInstant', ...shown);
  const once = repeat === 'once';
  const lasts = t('TrDelayX', int(once ? ms * columns : FOREVER_MS));
  return t('Layers', forward[once ? columns - 1 : 0],
    t('TransitionEffectL', t('TrConcat', 'TrInstant', passing, lasts), 'EFFECT_IGNITION'));
}
