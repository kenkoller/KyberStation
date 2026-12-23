import type { RGB } from '../types.js';

// Shapes and colors shared by the motion styles. They match the ProffieOS
// functions that the exported code uses.

/** ProffieOS Bump<>: a soft spot `width` wide (0-1 of the blade). */
export function bump(position: number, center: number, width: number): number {
  return Math.exp(-(((4 * (position - center)) / width) ** 2));
}

/** ProffieOS ChangeSlowly<>: move toward a target at a steady rate. */
export function approach(value: number, target: number, step: number): number {
  return Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step;
}

export function scaleColor(c: RGB, k: number): RGB {
  return { r: c.r * k, g: c.g * k, b: c.b * k };
}

export function brighten(c: RGB, k: number): RGB {
  return { r: c.r + (255 - c.r) * k, g: c.g + (255 - c.g) * k, b: c.b + (255 - c.b) * k };
}

/** Grays have no hue to turn, so designs that turn the hue start from red. */
export function withHue(c: RGB): RGB {
  return Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) < 64 ? { r: 255, g: 0, b: 0 } : c;
}

/** Turn the hue by `turns` of the color wheel, keeping brightness and saturation. */
export function rotateHue(c: RGB, turns: number): RGB {
  const max = Math.max(c.r, c.g, c.b);
  const range = max - Math.min(c.r, c.g, c.b);
  if (range === 0) return c;
  const sixth =
    max === c.r ? (c.g - c.b) / range : max === c.g ? 2 + (c.b - c.r) / range : 4 + (c.r - c.g) / range;
  const hue = sixth + turns * 6;
  const channel = (n: number) => {
    const k = (((n + hue) % 6) + 6) % 6;
    return max - range * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return { r: channel(5), g: channel(3), b: channel(1) };
}
