import { FrameStyle } from './BaseStyle.js';
import { lerpColor } from '../LEDArray.js';
import { approach, brighten, bump, rotateHue, withHue } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Each clash turns the hue by a sixth, so a duel leaves its mark on the blade. */
export class ResonanceStyle extends FrameStyle {
  readonly id = 'resonance';
  readonly name = 'Resonance';
  readonly description = 'Every clash retunes the crystal: the blade moves on to the next of six colors.';

  private hue = 0;

  protected step(seconds: number, context: StyleContext): void {
    const target = ((context.clashCount ?? 0) % 6) / 6;
    this.hue = approach(this.hue, target, 0.9 * seconds);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const color = rotateHue(withHue(context.config.baseColor), this.hue);
    return lerpColor(color, brighten(color, 0.35), 0.5 * bump(position, 0, 0.8));
  }
}
