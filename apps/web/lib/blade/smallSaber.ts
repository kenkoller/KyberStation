// Sizes for the small pictures of a saber: the gallery, the home page, the wizard.

/**
 * Blade width for a hilt this long, in CSS pixels. A 7/8" blade in an 11" hilt,
 * and half as wide again: drawn to size, a blade this small is only a thin line.
 */
export const smallBladeWidth = (hiltLength: number): number => Math.max(5, Math.round((hiltLength * 1.5 * 0.875) / 11));

/** Shares a saber's length out: a short blade, so that hilt and blade aren't hairlines. */
export function smallSaber(length: number): { bladeLength: number; hiltLength: number; bladeThickness: number } {
  const hiltLength = Math.round(length * 0.35);
  return { hiltLength, bladeLength: Math.round(length) - hiltLength, bladeThickness: smallBladeWidth(hiltLength) };
}
