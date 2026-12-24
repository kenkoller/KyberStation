import { FrameStyle } from './BaseStyle.js';
import { blend, scaleColor, smoothStep, stripesAt } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** The fairground strength tester, run by the clash sensor. */
export class HighStrikerStyle extends FrameStyle {
  readonly id = 'highStriker';
  readonly name = 'High Striker';
  readonly description = 'Hit something. The harder the hit, the higher the light climbs, and a really hard one rings the bell.';

  private since = Infinity;
  private time = 0;

  protected step(seconds: number): void {
    this.time += seconds;
    this.since = this.clashed ? 0 : this.since + seconds * 1000;
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor } = context.config;
    const waiting = stripesAt([scaleColor(baseColor, 0.43), scaleColor(baseColor, 0.12), { r: 70, g: 30, b: 0 }],
      position * 1430 - this.time * 2640);
    if (this.since > 2200) return waiting;
    const hit = Math.max(0, Math.min(1, ((context.clashStrength ?? 8) - 3) / 10));
    const dark = blend(scaleColor(baseColor, 0.03), waiting, (this.since - 1500) / 700);
    const [from, to] = position < 0.5
      ? [{ r: 0, g: 255, b: 30 }, { r: 255, g: 190, b: 0 }]
      : [{ r: 255, g: 190, b: 0 }, { r: 255, g: 0, b: 0 }];
    const climbed = position * 350 <= this.since ? 1 : 0;
    const lit = climbed * smoothStep(position, 0.107 + hit, -0.027) * Math.min(1, (2150 - this.since) / 700);
    const bar = blend(dark, blend(from, to, (position % 0.5) * 2), lit);
    if (hit < 0.916 || this.since > 1950) return bar;
    const flash = this.since % 101 < 30 ? { r: 255, g: 255, b: 255 } : { r: 255, g: 0, b: 0 };
    return blend(bar, flash, climbed * Math.min(1, (1950 - this.since) / 500));
  }
}
