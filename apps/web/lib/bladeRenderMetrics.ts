// ─── Blade Render Metrics — shared geometry for OV2 ─────────────────────────
//
// Sibling visualization panels (pixel strip, RGB line graph) need to draw
// their per-LED content at the same horizontal extent as the blade rendered
// by `BladeCanvas`. Today each sibling panel stretches its per-LED strip
// across the full container width, while `BladeCanvas` renders the blade
// at a fraction of the container width determined by blade inches. The
// mismatch means a 144-LED / 24" blade renders ~55% of container width in
// the canvas but 100% of container width in the pixel strip underneath —
// LED positions don't visually align between the two surfaces.
//
// `lib/blade/saberLayout.ts` places hilt and blades with the same constants, so
// blade, LEDs and graphs line up.
//
// Pure functions — no React, no DOM. Node-only vitest covers them.

/** The longest blade: it ends at AUTO_FIT_FILL, shorter ones before that. */
export const MAX_BLADE_INCHES = 40;
/**
 * BladeCanvas's auto-fit zoom targets `cw * AUTO_FIT_FILL` as the visible
 * extent of the hilt+blade run. Matches `computeFitZoom` in BladeCanvas.
 *
 * History:
 *   - W2 (2026-04-22): bumped 0.90 → 0.98. The extra 8% of container
 *     width made the saber fill its frame; old margin felt cramped.
 *   - v0.14.x pipeline cleanup (2026-04-26): rolled back to 0.90. The
 *     softened bloom threshold produces a much wider, smoother halo
 *     (~150 device pixels past the blade tip on a typical 1200px
 *     canvas). At 0.98 fill the halo + rounded tip cap got clipped at
 *     the right edge, so the user could not see the entire blade in
 *     the BLADE PREVIEW / PIXEL STRIP / RGB+LUMA panels. 0.90 reserves
 *     enough headroom that the full blade + glow is always visible
 *     even on the longest 40" preset.
 */
export const AUTO_FIT_FILL = 0.90;
/**
 * Map an LED count to the blade length in inches that BladeCanvas would
 * render it as. Re-exports the canonical implementation in
 * `lib/bladeLengths.ts` (which derives from `BLADE_LENGTH_PRESETS` in the
 * engine package) so the piecewise ladder has exactly one source of truth.
 *
 * @see {@link ./bladeLengths.ts} for the canonical implementation.
 */
import { inferBladeInches } from './bladeLengths';
export { inferBladeInches };

/** A usual hilt, in inches. It has to fit between the left edge and the blade. */
export const HILT_INCHES = 11;

export interface BladeRenderMetrics {
  /** Pixel X where the blade (not the hilt) begins within the container. */
  bladeLeftPx: number;
  /** Pixel width of the blade content within the container. */
  bladeWidthPx: number;
  /** Pixel X where the blade tip sits = bladeLeftPx + bladeWidthPx. */
  bladeRightPx: number;
  /** Pixel-per-LED pitch for the current LED count. */
  pixelsPerLed: number;
  /** Blade length in inches (20/24/28/32/36/40). */
  bladeInches: number;
  /** The container width the metrics were computed against. */
  containerWidthPx: number;
}

export interface ComputeBladeMetricsInput {
  containerWidthPx: number;
  ledCount: number;
  /**
   * Manual panX offset that BladeCanvas applies on top of its auto-fit.
   * Defaults to 0 (user hasn't scrolled). The sibling panels ignore panX
   * today — passing 0 here keeps them anchored to the canonical centered
   * position, which is what BladeCanvas's auto-fit produces on first load.
   */
  panX?: number;
  /**
   * Phase 1.5f: Point A as fraction-of-container-width × 1000 (e.g. 180 →
   * 0.18), from `useSaberPicture`. REGION_LIMITS' default when left out.
   */
  bladeStartFrac?: number;
}

/**
 * Default value mirrors `REGION_LIMITS.bladeStartFrac.default` in
 * `uiStore.ts`. Kept here (not imported from the store) so this module
 * stays store-agnostic for headless vitest + non-browser callers.
 */
const DEFAULT_BLADE_START_FRAC = 210;

/**
 * Compute the blade's visible pixel rect within a given container width.
 *
 * Phase 1.5f (v0.14.0):
 *   bladeLeftPx  = containerWidthPx * (bladeStartFrac / 1000)
 *   maxBladePx   = containerWidthPx * AUTO_FIT_FILL - bladeLeftPx
 *   bladeWidthPx = maxBladePx * (bladeInches / MAX_BLADE_INCHES)
 *
 * The user-draggable vertical divider in CanvasLayout drives
 * `bladeStartFrac` via uiStore. A 40" blade fills the entire
 * post-divider space; shorter blades render proportionally shorter
 * from the divider rightward. Same math is shared by all three rails
 * (blade, pixel strip, analysis slot) so they align 1:1 on Point A
 * (the divider) and Point B (the blade tip).
 *
 * Pixel-per-LED = bladeWidthPx / ledCount, clamped to at least 0.5 so
 * the downstream `Math.max(cellW - 0.3, 0.5)` render path in the pixel
 * strip stays well-defined even at extreme LED counts.
 */
export function computeBladeRenderMetrics(
  input: ComputeBladeMetricsInput,
): BladeRenderMetrics {
  const { containerWidthPx, ledCount } = input;
  const bladeStartFrac = input.bladeStartFrac ?? DEFAULT_BLADE_START_FRAC;

  const bladeInches = inferBladeInches(ledCount);

  const bladeLeftPx = containerWidthPx * (bladeStartFrac / 1000);
  // Right end of the usable region (container's AUTO_FIT_FILL margin
  // reserves a sliver of breathing room on the far right).
  const usableRightPx = containerWidthPx * AUTO_FIT_FILL;
  const maxBladePx = Math.max(0, usableRightPx - bladeLeftPx);
  const bladeWidthPx = maxBladePx * (bladeInches / MAX_BLADE_INCHES);
  const pixelsPerLed = ledCount > 0 ? bladeWidthPx / ledCount : 0;

  return {
    bladeLeftPx,
    bladeWidthPx,
    bladeRightPx: bladeLeftPx + bladeWidthPx,
    pixelsPerLed,
    bladeInches,
    containerWidthPx,
  };
}
