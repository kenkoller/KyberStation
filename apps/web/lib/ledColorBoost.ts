import type { BladeConfig, RGB } from '@kyberstation/engine';

/**
 * Colors that look rich on a monitor can look washed out on a blade: the
 * white part of a color (its smallest channel) reads much brighter through
 * a diffuser. The boost removes some of that white part on export. The
 * design itself is never changed.
 */
export const COLOR_BOOST_LEVELS = [
  { id: 'off', label: 'Off', amount: 0 },
  { id: 'vivid', label: 'Vivid', amount: 0.4 },
  { id: 'max', label: 'Max', amount: 0.8 },
] as const;

export type ColorBoostLevel = (typeof COLOR_BOOST_LEVELS)[number]['id'];

/** Below this saturation a color is meant to be white and is left alone. */
const WHITE_SATURATION = 0.15;
/** From here up the full boost applies; between the two it ramps in. */
const FULL_BOOST_SATURATION = 0.35;

/** Raise saturation, keeping hue and the brightest channel as they are. */
export function boostColor(color: RGB, amount: number): RGB {
  const max = Math.max(color.r, color.g, color.b);
  const min = Math.min(color.r, color.g, color.b);
  if (amount <= 0 || max <= 0 || max === min) return color;

  const saturation = (max - min) / max;
  const ramp = Math.min(
    1,
    Math.max(0, (saturation - WHITE_SATURATION) / (FULL_BOOST_SATURATION - WHITE_SATURATION)),
  );
  const boosted = saturation + Math.min(1, amount) * ramp * (1 - saturation);
  const scale = boosted / saturation;
  const channel = (value: number) => Math.max(0, Math.round(max - (max - value) * scale));
  return { r: channel(color.r), g: channel(color.g), b: channel(color.b) };
}

function isRgb(value: object): value is RGB {
  const { r, g, b } = value as Partial<RGB>;
  return typeof r === 'number' && typeof g === 'number' && typeof b === 'number';
}

function boostValue(value: unknown, amount: number): unknown {
  if (Array.isArray(value)) return value.map((item) => boostValue(item, amount));
  // Skip null, primitives and typed arrays (image data).
  if (value === null || typeof value !== 'object' || ArrayBuffer.isView(value)) return value;
  if (isRgb(value)) return { ...value, ...boostColor(value, amount) };
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, boostValue(item, amount)]),
  );
}

/** A copy of `config` with every color in it boosted. */
export function boostConfigColors(config: BladeConfig, level: ColorBoostLevel): BladeConfig {
  const amount = COLOR_BOOST_LEVELS.find((l) => l.id === level)?.amount ?? 0;
  if (amount === 0) return config;
  return boostValue(config, amount) as BladeConfig;
}
