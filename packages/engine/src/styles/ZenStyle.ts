import { FrameStyle } from './BaseStyle.js';
import { approach, blend, brighten, Grain, scaleColor, smoothStep } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Calm while the saber is still, restless while it moves. */
export class ZenStyle extends FrameStyle {
  readonly id = 'zen';
  readonly name = 'Zen';
  readonly description = 'Hold still and it breathes. Move and the calm breaks.';

  private moving = 0;
  private breath = 0;
  private readonly grain = new Grain(0.47);

  protected step(seconds: number, context: StyleContext): void {
    this.moving = approach(this.moving, Math.min(1, context.swingSpeed / 0.3), 0.427 * seconds);
    this.breath = (this.breath + (8 / 60) * seconds) % 1;
    this.grain.roll();
  }

  protected shade(position: number, context: StyleContext): RGB {
    const calm = context.config.baseColor;
    const disturbed = (context.config.gradientEnd as RGB | undefined) ?? { r: 0, g: 70, b: 255 };
    const full = 0.488 + 0.671 * Math.sin(this.breath * 2 * Math.PI);
    const still = blend(scaleColor(calm, 0.12), calm, smoothStep(position, full, 1.22));
    return blend(still, blend(disturbed, brighten(disturbed, 0.6), this.grain.at(position)), this.moving);
  }
}
