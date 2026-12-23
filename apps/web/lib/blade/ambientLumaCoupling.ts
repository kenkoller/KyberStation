// ─── Ambient tint ────────────────────────────────────────────────────
//
// The brighter the halo, the more the dark background picks up the
// blade's color. `tests/rendererGoldenHash/inlineRenderPaths.test.ts`
// pins the result.

/** Below this average-luma threshold, the tint is still painted but
 *  uses the saturation floor (0.003). Documented for the test harness. */
export const AMBIENT_TINT_ALPHA_FLOOR = 0.003;
/** Mip-2 luma → ambient-tint α coefficient. */
export const AMBIENT_TINT_LUMA_COEFFICIENT = 0.04;
/** Mip-2 luma → wash α coefficient (Layer 18 — dormant in v0.14.x). */
export const AMBIENT_WASH_LUMA_COEFFICIENT = 0.18;
/** Saturation floor for the dormant wash α. */
export const AMBIENT_WASH_ALPHA_FLOOR = 0.005;
/** Reduce-bloom (a11y) multiplier — matches BladeCanvas's `reduceBloom ? 0.4 : 1`. */
export const REDUCE_BLOOM_ALPHA_SCALE = 0.4;

/**
 * Compute the ambient-tint α from a mip-2 luma value.
 *
 *   α = max(AMBIENT_TINT_ALPHA_FLOOR, avgLuma × AMBIENT_TINT_LUMA_COEFFICIENT) × reduceBloomScale
 *
 * `reduceBloom = true` scales α by 0.4 — matches the a11y knob in the
 * live workbench.
 */
export function ambientTintAlpha(
  avgBloomLum: number,
  reduceBloom: boolean = false,
): number {
  const reduceScale = reduceBloom ? REDUCE_BLOOM_ALPHA_SCALE : 1;
  return Math.max(AMBIENT_TINT_ALPHA_FLOOR, avgBloomLum * AMBIENT_TINT_LUMA_COEFFICIENT) * reduceScale;
}

/**
 * Compute the dormant Layer-18 wash α from a mip-2 luma value.
 *
 *   α = max(AMBIENT_WASH_ALPHA_FLOOR, avgLuma × AMBIENT_WASH_LUMA_COEFFICIENT) × reduceBloomScale
 *
 * Exposed for any future re-enable of the floor / ceiling / hilt
 * washes. BladeCanvas currently reads it into a `void` so the formula
 * stays alive against the eventual re-enable.
 */
export function ambientWashAlpha(
  avgBloomLum: number,
  reduceBloom: boolean = false,
): number {
  const reduceScale = reduceBloom ? REDUCE_BLOOM_ALPHA_SCALE : 1;
  return Math.max(AMBIENT_WASH_ALPHA_FLOOR, avgBloomLum * AMBIENT_WASH_LUMA_COEFFICIENT) * reduceScale;
}

/** Parameters for `paintAmbientTint`. */
export interface AmbientTintParams {
  /** Mip-2 luma proxy (0–1). `BladeLightResult.ambient`. */
  avgBloomLum: number;
  /** Number of lit LEDs (skip the paint when 0 — saves the alloc). */
  activeCount: number;
  /** Pre-saturated blade color used for the tint. */
  bladeColor: { r: number; g: number; b: number };
  /** Canvas width (px). */
  cw: number;
  /** Canvas height (px). */
  ch: number;
  /** a11y reduce-bloom flag — scales α by 0.4 when true. */
  reduceBloom?: boolean;
}

/**
 * Paint a full-canvas color tint that pulls the dark surroundings
 * toward the blade hue. No-op when no LEDs are lit.
 *
 * Does NOT save/restore the context — sets `fillStyle` only, no
 * composite-mode or transform changes.
 */
export function paintAmbientTint(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  params: AmbientTintParams,
): void {
  const { avgBloomLum, activeCount, bladeColor, cw, ch } = params;
  const reduceBloom = params.reduceBloom ?? false;
  if (activeCount <= 0) return;
  const alpha = ambientTintAlpha(avgBloomLum, reduceBloom);
  ctx.fillStyle = `rgba(${bladeColor.r | 0},${bladeColor.g | 0},${bladeColor.b | 0},${alpha})`;
  ctx.fillRect(0, 0, cw, ch);
}
