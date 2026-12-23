import { FrameStyle } from './BaseStyle.js';
import { approach, blend, brighten, humFlicker, scaleColor, Sparkles } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** A blade that only shows while it moves. */
export class GhostStyle extends FrameStyle {
  readonly id = 'ghost';
  readonly name = 'Ghost';
  readonly description = 'Almost invisible until you swing it.';

  private swing = 0;
  private flicker = 0;
  private readonly motes = new Sparkles(2.5, 1100);

  protected step(seconds: number, context: StyleContext): void {
    this.swing = approach(this.swing, Math.min(1, context.swingSpeed * 1.25), 2.14 * seconds);
    this.flicker = humFlicker(context);
    this.motes.step(seconds);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor } = context.config;
    const seen = blend(baseColor, brighten(baseColor, 0.47), this.flicker);
    const body = blend(scaleColor(baseColor, 0.045), seen, this.swing);
    return blend(body, brighten(baseColor, 0.6), this.motes.at(position) * (1 - this.swing));
  }
}
