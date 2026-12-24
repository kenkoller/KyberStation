// Draws a blade once, for share cards and GIFs. The look comes from
// `light.ts`, the same model the editor and thumbnails use. The golden-hash
// tests in `tests/rendererGoldenHash/` pin what this draws.

import { BladeLight } from './light';
import type { LedBufferLike, BladeRenderOptions } from './types';

/** `coreH` counts the soft edge; the tube itself is a little slimmer. */
export const TUBE_RADIUS = 0.4;

export function drawWorkbenchBlade(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  leds: LedBufferLike,
  options: BladeRenderOptions,
): void {
  new BladeLight().draw(ctx, leds, {
    look: options.look,
    tip: options.tip,
    shape: options.shape,
    startX: options.bladeStartPx,
    length: options.bladeLenPx,
    centerY: options.bladeYPx,
    radius: options.coreH * TUBE_RADIUS,
    width: options.cw,
    height: options.ch,
    brightness: (options.effectiveBri ?? 1) * (options.shimmer ?? 1),
    haloScale: options.reduceBloom ? 0 : 1,
    composite: options.bladeComposite,
  });
}
