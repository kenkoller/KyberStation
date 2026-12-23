import { FrameStyle } from './BaseStyle.js';
import { lerpColor } from '../LEDArray.js';
import { approach, rotateHue, withHue } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** The twist of the hilt picks the hue; the tip follows a moment later. */
export class KyberDialStyle extends FrameStyle {
  readonly id = 'kyberDial';
  readonly name = 'Kyber Dial';
  readonly description = 'Twist the hilt to turn the blade through every color. New color flows out from the hilt.';

  private hilt = 0;
  private tip = 0;

  protected step(seconds: number, context: StyleContext): void {
    this.hilt = Math.abs(context.twistAngle);
    this.tip = approach(this.tip, this.hilt, 0.45 * seconds);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const color = withHue(context.config.baseColor);
    return lerpColor(rotateHue(color, this.hilt), rotateHue(color, this.tip), position);
  }
}
