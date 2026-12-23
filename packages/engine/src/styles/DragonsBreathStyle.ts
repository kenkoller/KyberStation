import { FrameStyle } from './BaseStyle.js';
import { approach, blend, Grain, scaleColor, smoothStep, WHITE } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

const CELLS = 144;
const FEED = 5;

/** Heat that enters at the hilt and cools on its way up, like StyleFire<>. */
class Flames {
  private readonly heat: number[] = new Array(CELLS + FEED + 3).fill(0);
  private due = 0;

  step(seconds: number): void {
    const { heat } = this;
    for (this.due += seconds; this.due >= 0.01; this.due -= 0.01) {
      for (let i = 0; i < FEED; i++) heat[CELLS + i] = 4 + 2200 * Math.random() * Math.random() * Math.random();
      for (let i = 0; i < CELLS; i++) {
        const drifted = (heat[i + FEED - 1] * 3 + heat[i + FEED] * 10 + heat[i + FEED + 1] * 3) / 16;
        heat[i] = Math.max(0, drifted - Math.floor(Math.random() * 4));
      }
    }
  }

  /** 1 is the first color, 2 the second, 3 white. */
  at(position: number): number {
    return this.heat[CELLS - 1 - Math.round(position * (CELLS - 1))] / 256;
  }
}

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
    const heat = this.flames.at(position);
    const fire = heat < 1 ? scaleColor(baseColor, heat)
      : heat < 2 ? blend(baseColor, hot, heat - 1) : blend(hot, WHITE, heat - 2);
    return blend(ember, fire, smoothStep(position, 0.046 + 1.083 * this.breath, -0.275));
  }
}
