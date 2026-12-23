// ─── UnrealBloom ─────────────────────────────────────────────────────
//
// Bloom tuned for the way a polycarbonate blade glows: a wide, soft halo
// built from several mip levels, so the brightest LED pixels bleed out
// without the visible stepping of a single Gaussian. Paired with the
// polycarbonate diffusion pass — see BladePostProcessing.

import { BloomEffect } from 'postprocessing';

/** Pixels dimmer than `luminanceThreshold` don't glow, which keeps the hilt crisp. */
export function createBladeBloom(intensity: number): BloomEffect {
  return new BloomEffect({
    intensity,
    luminanceThreshold: 0.1,
    luminanceSmoothing: 0.4,
    mipmapBlur: true,
    levels: 6,
    radius: 0.85,
  });
}

/**
 * Pure helper: given the user's reduce-bloom preference, return the
 * scaled bloom intensity. Exposed so callers (and tests) can resolve
 * the final intensity without mounting the component.
 *
 * `reducedMotion` doesn't currently scale bloom on its own — only the
 * explicit `reduceBloom` toggle does — but we accept both and treat
 * the union so future tuning has one place to change.
 */
export function resolveBloomIntensity(
  baseIntensity: number,
  options: { reduceBloom?: boolean; reducedMotion?: boolean } = {},
): number {
  if (options.reduceBloom || options.reducedMotion) {
    // Drop intensity to ~40% of base — visible halo, less photosensitive.
    return baseIntensity * 0.4;
  }
  return baseIntensity;
}
