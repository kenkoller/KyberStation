import { FrameStyle } from './BaseStyle.js';
import { approach, blend, bump, humFlicker, scaleColor, smoothStep } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

const BLACK: RGB = { r: 0, g: 0, b: 0 };
const EMPTY: RGB = { r: 255, g: 0, b: 0 };
const HALF: RGB = { r: 255, g: 170, b: 0 };
const FULL: RGB = { r: 0, g: 255, b: 30 };

/** Straight down, the blade is a battery meter with a mark at every quarter. */
export class FuelGaugeStyle extends FrameStyle {
  readonly id = 'fuelGauge';
  readonly name = 'Fuel Gauge';
  readonly description = 'Point it straight down to see how much battery is left, green to red.';

  private shown = 0;
  private flicker = 0;

  protected step(seconds: number, context: StyleContext): void {
    this.shown = approach(this.shown, (context.bladeAngle + 1) / 2 < 4000 / 32768 ? 1 : 0, 3.05 * seconds);
    this.flicker = 0.4 * humFlicker(context);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const base = scaleColor(context.config.baseColor, 1 - this.flicker);
    if (this.shown === 0) return base;
    const charge = context.batteryLevel;
    const color = charge < 0.5 ? blend(EMPTY, HALF, charge * 2) : blend(HALF, FULL, charge * 2 - 1);
    let meter = blend({ r: 10, g: 10, b: 14 }, color, smoothStep(position, 0.0153 + 1.001 * charge, -0.0275));
    for (const quarter of [0.25, 0.5, 0.75]) meter = blend(meter, BLACK, bump(position, quarter, 0.0275));
    return blend(base, meter, this.shown);
  }
}
