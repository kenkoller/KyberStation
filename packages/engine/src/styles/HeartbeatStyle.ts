import { FrameStyle } from './BaseStyle.js';
import { lerpColor } from '../LEDArray.js';
import { approach, brighten, bump, scaleColor } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Two bumps per beat; the pulse rises from 55 to 170 a minute with motion. */
export class HeartbeatStyle extends FrameStyle {
  readonly id = 'heartbeat';
  readonly name = 'Heartbeat';
  readonly description = 'A double pulse runs up the blade and races when you move.';

  private effort = 0;
  private beat = 0;

  protected step(seconds: number, context: StyleContext): void {
    this.effort = approach(this.effort, Math.min(1, context.swingSpeed * 1.67), 0.3 * seconds);
    this.beat = (this.beat + ((55 + 115 * this.effort) / 60) * seconds) % 1;
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor } = context.config;
    const at = -0.2 + this.beat * 1.95;
    const first = lerpColor(scaleColor(baseColor, 0.18), baseColor, bump(position, at, 0.5));
    return lerpColor(first, brighten(baseColor, 0.5), bump(position, at - 0.42, 0.3));
  }
}
