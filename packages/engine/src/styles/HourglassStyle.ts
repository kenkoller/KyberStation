import { FrameStyle } from './BaseStyle.js';
import { approach, blend, brighten, bump, Grain, smoothStep } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Sand that needs six seconds to run to the low end. */
export class HourglassStyle extends FrameStyle {
  readonly id = 'hourglass';
  readonly name = 'Hourglass';
  readonly description = 'Point it down and sand pours to the tip. Turn it over to pour it back.';

  private poured = 0;
  private down = false;
  private readonly falls = [0, 0, 0];
  private readonly grain = new Grain(0.23);

  protected step(seconds: number, context: StyleContext): void {
    this.down = context.bladeAngle < 0;
    this.poured = approach(this.poured, this.down ? 1 : 0, 0.168 * seconds);
    [70, 97, 131].forEach((perMinute, i) => (this.falls[i] = (this.falls[i] + (perMinute / 60) * seconds) % 1));
    this.grain.roll();
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor } = context.config;
    const sand = blend(baseColor, brighten(baseColor, 0.3), this.grain.at(position));
    let color: RGB = { r: 0, g: 6, b: 34 };
    if (this.poured > 0.015 && this.poured < 0.983) {
      for (const fall of this.falls) {
        color = blend(color, brighten(baseColor, 0.4), bump(position, this.down ? fall : 1 - fall, 0.049));
      }
    }
    color = blend(color, sand, smoothStep(position, 0.61 - 0.656 * this.poured, -0.027));
    return blend(color, sand, smoothStep(position, 1.047 - 0.657 * this.poured, 0.027));
  }
}
