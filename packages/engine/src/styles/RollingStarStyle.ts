import { FrameStyle } from './BaseStyle.js';
import { lerpColor } from '../LEDArray.js';
import { approach, bump, scaleColor } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** A bead of light that rolls downhill and rests when the blade is level. */
export class RollingStarStyle extends FrameStyle {
  readonly id = 'rollingStar';
  readonly name = 'Rolling Star';
  readonly description = 'Tilt the blade and a star rolls to the low end, faster the steeper you hold it.';

  private star = 0.5;

  protected step(seconds: number, context: StyleContext): void {
    const { bladeAngle } = context;
    this.star = approach(this.star, bladeAngle < 0 ? 0.94 : 0.06, Math.abs(bladeAngle) * 1.8 * seconds);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor } = context.config;
    const glow = lerpColor(scaleColor(baseColor, 0.12), baseColor, bump(position, this.star, 0.7));
    return lerpColor(glow, { r: 255, g: 255, b: 255 }, bump(position, this.star, 0.14));
  }
}
