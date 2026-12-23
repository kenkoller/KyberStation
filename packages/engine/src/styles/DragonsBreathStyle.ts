import { FrameStyle } from './BaseStyle.js';
import { approach, blend, Flames, Grain, scaleColor, smoothStep } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Embers that turn to fire while the blade moves. */
export class DragonsBreathStyle extends FrameStyle {
  readonly id = 'dragonsBreath';
  readonly name = "Dragon's Breath";
  readonly description = 'Embers at rest. Keep swinging to breathe fire along the blade.';

  private breath = 0;
  private readonly embers = new Grain(0.31);
  private readonly flames = new Flames();

  protected step(seconds: number, context: StyleContext): void {
    const swing = Math.min(1, context.swingSpeed / 0.7);
    this.breath = approach(this.breath, swing, (0.366 + 1.465 * swing) * seconds);
    this.embers.roll();
    this.flames.step(seconds);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor } = context.config;
    const hot = (context.config.gradientEnd as RGB | undefined) ?? { r: 210, g: 255, b: 0 };
    const ember = scaleColor(baseColor, 0.1 + 0.19 * this.embers.at(position));
    return blend(ember, this.flames.color(position, baseColor, hot), smoothStep(position, 0.046 + 1.083 * this.breath, -0.275));
  }
}
