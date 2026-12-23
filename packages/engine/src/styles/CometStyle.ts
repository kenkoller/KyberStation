import { FrameStyle } from './BaseStyle.js';
import { blend, Sparkles, waveFromHilt } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** A flick of the blade sends a streak to the tip. */
export class CometStyle extends FrameStyle {
  readonly id = 'comet';
  readonly name = 'Comet';
  readonly description = 'Swing sharply and a comet streaks out to the tip.';

  private armed = true;
  private since = Infinity;
  private readonly stars = new Sparkles(4, 700);

  protected step(seconds: number, context: StyleContext): void {
    const flick = context.swingSpeed >= 0.4 && this.armed;
    if (flick) this.armed = false;
    if (context.swingSpeed < 0.2) this.armed = true;
    this.since = flick ? 0 : this.since + seconds * 1000;
    this.stars.step(seconds);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const sky = blend({ r: 3, g: 4, b: 30 }, { r: 90, g: 110, b: 255 }, this.stars.at(position));
    const tail = blend(sky, context.config.baseColor, waveFromHilt(position, this.since, 500, 350, 550));
    return blend(tail, { r: 255, g: 235, b: 200 }, waveFromHilt(position, this.since, 200, 110, 420));
  }
}
