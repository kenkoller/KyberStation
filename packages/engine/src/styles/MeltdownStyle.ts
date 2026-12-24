import { FrameStyle } from './BaseStyle.js';
import { blend, bump, Grain, humFlicker, scaleColor, WHITE } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** A lockup that gets hotter the longer it is held. */
export class MeltdownStyle extends FrameStyle {
  readonly id = 'meltdown';
  readonly name = 'Meltdown';
  readonly description = 'Hold a lockup. The contact point glows, spreads and goes white hot.';

  private held = 0;
  private glow = 0;
  private white = 0;
  private flicker = 0;
  private readonly grain = new Grain(0.6);

  protected step(seconds: number, context: StyleContext): void {
    this.held = context.lockupHeld ? this.held + seconds : 0;
    this.glow = context.lockupHeld ? Math.min(1, this.glow + seconds / 1.5) : Math.max(0, this.glow - seconds / 2.5);
    this.white = this.held > 2.5 ? Math.min(1, this.white + seconds / 2)
      : context.lockupHeld ? this.white : Math.max(0, this.white - seconds / 0.9);
    this.flicker = 0.4 * humFlicker(context);
    this.grain.roll();
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor, lockupColor, lockupPosition } = context.config;
    const contact = lockupPosition ?? 0.55;
    const noise = this.grain.at(position);
    const hot = blend(lockupColor, { r: 255, g: 190, b: 60 }, noise);
    const whiteHot = blend(WHITE, { r: 255, g: 210, b: 120 }, noise);
    const glowing = blend(scaleColor(baseColor, 1 - this.flicker), hot, this.glow * bump(position, contact, 0.488));
    return blend(glowing, whiteHot, this.white * bump(position, contact, 0.916));
  }
}
