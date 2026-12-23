import { FrameStyle } from './BaseStyle.js';
import { lerpColor } from '../LEDArray.js';
import { brighten, bump, scaleColor } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Drifting cloud, distant flickers, and a strike when a swing passes full speed. */
export class StormStyle extends FrameStyle {
  readonly id = 'storm';
  readonly name = 'Storm';
  readonly description = 'A dark thundercloud. Every hard swing throws lightning along the blade.';

  private strike = 0;
  private armed = true;
  private spot = 0.5;
  private drift = 0;

  protected step(seconds: number, context: StyleContext): void {
    const fast = context.swingSpeed >= 0.6;
    this.strike = Math.max(0, this.strike - 2.4 * seconds);
    if (fast && this.armed) this.strike = 1;
    if (!fast && Math.random() < 0.4 * seconds) this.strike = Math.max(this.strike, 0.4);
    if (context.swingSpeed < 0.4) this.armed = true;
    if (fast) this.armed = false;
    this.spot = Math.max(0, Math.min(1, this.spot + (Math.random() - 0.5) * 0.3));
    this.drift += seconds;
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor } = context.config;
    const cloud = 0.16 + 0.11 * Math.sin(position * 9 + this.drift * 0.9) * Math.sin(position * 4 - this.drift * 0.5);
    const bolt = this.strike * Math.max(0.35 * Math.random(), bump(position, this.spot, 0.9));
    return lerpColor(scaleColor(baseColor, cloud), brighten(baseColor, 0.8), bolt);
  }
}
