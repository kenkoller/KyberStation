import { FrameStyle } from './BaseStyle.js';
import { lerpColor } from '../LEDArray.js';
import { approach, brighten } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Heat that builds while the blade moves and drains while it rests. */
export class FuryStyle extends FrameStyle {
  readonly id = 'fury';
  readonly name = 'Fury';
  readonly description = 'Keep swinging and heat climbs the blade from the hilt. Hold still and it cools.';

  private heat = 0;

  protected step(seconds: number, context: StyleContext): void {
    const swing = Math.min(1, context.swingSpeed * 2.5);
    this.heat = approach(this.heat, swing, (0.12 + swing * 0.21) * seconds);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor, gradientEnd } = context.config;
    const hot = (gradientEnd as RGB | undefined) ?? { r: 255, g: 60, b: 0 };
    const edge = -0.12 + this.heat * 1.22;
    const inside = Math.max(0, Math.min(1, (edge + 0.09 - position) / 0.18));
    const flicker = lerpColor(hot, brighten(hot, 0.5), Math.random());
    return lerpColor(baseColor, flicker, inside * inside * (3 - 2 * inside));
  }
}
