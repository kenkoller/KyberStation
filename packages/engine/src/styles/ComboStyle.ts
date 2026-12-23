import { FrameStyle } from './BaseStyle.js';
import { blend, Grain, humFlicker, rotateHue, scaleColor, WHITE, withHue } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

const TOP = 5;
const RESET_MS = 3000;

/** Counts clashes that follow each other closely. */
export class ComboStyle extends FrameStyle {
  readonly id = 'combo';
  readonly name = 'Combo';
  readonly description = 'Clashes in quick succession move the color up a step. Three seconds without one and it starts over.';

  private hits = 0;
  private since = Infinity;
  private from = 0;
  private shown = 0;
  private fade = 1;
  private flicker = 0;
  private readonly grain = new Grain(0.78);

  protected step(seconds: number, context: StyleContext): void {
    this.since = this.clashed ? 0 : this.since + seconds * 1000;
    if (this.clashed) this.hits = Math.min(TOP, this.hits + 1);
    else if (this.since >= RESET_MS) this.hits = 0;
    this.fade = Math.min(1, this.fade + seconds / 0.2);
    if (this.hits !== this.shown) [this.from, this.shown, this.fade] = [this.shown, this.hits, 0];
    this.flicker = 0.25 * humFlicker(context);
    this.grain.roll();
  }

  protected shade(position: number, context: StyleContext): RGB {
    const base = withHue(context.config.baseColor);
    const color = (step: number) => {
      const hue = rotateHue(base, step / 6);
      return step === TOP ? blend(hue, WHITE, this.grain.at(position)) : scaleColor(hue, 1 - this.flicker);
    };
    return this.fade === 1 ? color(this.shown) : blend(color(this.from), color(this.shown), this.fade);
  }
}
