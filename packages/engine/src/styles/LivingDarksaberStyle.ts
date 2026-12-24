import { FrameStyle } from './BaseStyle.js';
import { approach, blend, Grain, smoothStep, Sparkles, WHITE } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** The Darksaber, asleep until it is swung. */
export class LivingDarksaberStyle extends FrameStyle {
  readonly id = 'livingDarksaber';
  readonly name = 'Living Darksaber';
  readonly description = 'Black with white ends at rest. Swing it and it crackles.';

  private swing = 0;
  private readonly grain = new Grain(0.153);
  private readonly sparks = new Sparkles(12, 1600);

  protected step(seconds: number, context: StyleContext): void {
    this.swing = approach(this.swing, Math.min(1, context.swingSpeed * 1.25), 2.14 * seconds);
    this.grain.roll();
    this.sparks.step(seconds);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const crackle = blend({ r: 4, g: 4, b: 6 }, context.config.baseColor, this.swing * this.grain.at(position) * 0.793);
    const core = blend(crackle, WHITE, this.swing * this.sparks.at(position));
    return blend(core, WHITE, smoothStep(position, 0.055, -0.049) + smoothStep(position, 0.946, 0.049));
  }
}
