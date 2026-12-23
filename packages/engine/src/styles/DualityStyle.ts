import { FrameStyle } from './BaseStyle.js';
import { approach, blend, bump, humFlicker, scaleColor, smoothStep, WHITE } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Two colors share the blade; the way it points decides which one wins. */
export class DualityStyle extends FrameStyle {
  readonly id = 'duality';
  readonly name = 'Duality';
  readonly description = 'Raise the blade for one color, lower it for the other. In between, a seam slides along it.';

  private raised = 0.5;
  private flicker = 0;

  protected step(seconds: number, context: StyleContext): void {
    const target = Math.max(0, Math.min(1, (context.bladeAngle + 1) - 0.5));
    this.raised = approach(this.raised, target, 1.83 * seconds);
    this.flicker = 0.4 * humFlicker(context);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const high = context.config.baseColor;
    const low = (context.config.gradientEnd as RGB | undefined) ?? { r: 255, g: 10, b: 0 };
    const seam = 1.1 - 1.19 * this.raised;
    const two = blend(high, low, smoothStep(position, seam, -0.076));
    return blend(scaleColor(two, 1 - this.flicker), WHITE, bump(position, seam, 0.092));
  }
}
