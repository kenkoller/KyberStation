import { FrameStyle } from './BaseStyle.js';
import { approach, blend, Grain, scaleColor, smoothStep, waveFromHilt, WHITE } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Swings charge it, a clash empties it. */
export class KineticBatteryStyle extends FrameStyle {
  readonly id = 'kineticBattery';
  readonly name = 'Kinetic Battery';
  readonly description = 'Five swings fill the blade. A clash lets it all go in one white wave.';

  private charge = 0;
  private level = 0;
  private armed = true;
  private since = Infinity;
  private readonly grain = new Grain(0.47);

  protected step(seconds: number, context: StyleContext): void {
    const fast = context.swingSpeed >= 0.3;
    if (this.clashed) this.charge = 0;
    if (fast && this.armed) this.charge = Math.min(1, this.charge + 0.2);
    if (fast) this.armed = false;
    if (context.swingSpeed < 0.198) this.armed = true;
    this.level = approach(this.level, this.charge, 1.53 * seconds);
    this.since = this.clashed ? 0 : this.since + seconds * 1000;
    this.grain.roll();
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor } = context.config;
    const full = (context.config.gradientEnd as RGB | undefined) ?? { r: 0, g: 255, b: 210 };
    const charge = this.level > 0.976
      ? blend(full, WHITE, this.grain.at(position))
      : blend(scaleColor(baseColor, 0.09), blend(baseColor, full, this.level), smoothStep(position, this.level, -0.076));
    return blend(charge, WHITE, waveFromHilt(position, this.since, 600, 200, 350));
  }
}
