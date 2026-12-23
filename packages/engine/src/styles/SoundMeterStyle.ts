import { FrameStyle } from './BaseStyle.js';
import { lerpColor } from '../LEDArray.js';
import { brighten, bump, scaleColor } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Lit from the hilt as far as the sound is loud, with a marker at the last peak. */
export class SoundMeterStyle extends FrameStyle {
  readonly id = 'soundMeter';
  readonly name = 'Sound Meter';
  readonly description = 'The blade is a level meter for the saber\'s own sound, with a falling peak marker.';

  private level = 0;
  private peak = 0;
  private held = 0;

  protected step(seconds: number, context: StyleContext): void {
    const sound = Math.min(1, (0.45 + context.soundLevel) * Math.random());
    this.level = Math.max(sound, this.level - 3 * seconds);
    this.held += seconds;
    if (this.held > 0.4) this.peak -= 0.45 * seconds;
    if (this.level >= this.peak) [this.peak, this.held] = [this.level, 0];
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor, edgeColor } = context.config;
    const lit = lerpColor(baseColor, (edgeColor as RGB | undefined) ?? brighten(baseColor, 0.5), position);
    const inside = Math.max(0, Math.min(1, (this.level + 0.04 - position) / 0.08));
    const bar = lerpColor(scaleColor(baseColor, 0.08), lit, inside);
    return lerpColor(bar, { r: 255, g: 255, b: 255 }, bump(position, this.peak, 0.1));
  }
}
