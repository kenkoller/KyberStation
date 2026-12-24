import { FrameStyle } from './BaseStyle.js';
import { approach, blend, humFlicker, scaleColor } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Two colors in one blade; the way it points decides how much of each you see. */
export class DualityStyle extends FrameStyle {
  readonly id = 'duality';
  readonly name = 'Duality';
  readonly description = 'Raise the blade for one color, lower it for the other. In between, the whole blade shifts from one to the other.';

  private raised = 0.5;
  private color: RGB = { r: 0, g: 0, b: 0 };

  protected step(seconds: number, context: StyleContext): void {
    const target = Math.max(0, Math.min(1, context.bladeAngle + 0.5));
    this.raised = approach(this.raised, target, 1.83 * seconds);
    const low = (context.config.gradientEnd as RGB | undefined) ?? { r: 255, g: 10, b: 0 };
    this.color = scaleColor(blend(low, context.config.baseColor, this.raised), 1 - 0.4 * humFlicker(context));
  }

  protected shade(): RGB {
    return this.color;
  }
}
