import { FrameStyle } from './BaseStyle.js';
import { approach, scaleColor, stripesAt } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Bands of light that a twist of the hilt tunes. */
export class FrequencyStyle extends FrameStyle {
  readonly id = 'frequency';
  readonly name = 'Frequency';
  readonly description = 'Twist slowly to tune it: the bands stretch and slow down.';

  private twist = -1;
  private offset = 0;

  protected step(seconds: number, context: StyleContext): void {
    const turn = (((2 * context.twistAngle) % 2) + 2) % 2;
    const target = turn > 1 ? 2 - turn : turn;
    this.twist = this.twist < 0 ? target : approach(this.twist, target, 1.53 * seconds);
    this.offset += ((-3000 + 2800 * this.twist) * 1e6 * seconds) / 333 / 1024;
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor } = context.config;
    const second = (context.config.gradientEnd as RGB | undefined) ?? { r: 0, g: 90, b: 255 };
    const gap = scaleColor(second, 0.2);
    const width = 3500 + 18500 * this.twist;
    return stripesAt([baseColor, gap, second, gap], this.offset + (position * 143 * 50000) / width);
  }
}
