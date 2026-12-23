import { FrameStyle } from './BaseStyle.js';
import { blend, bump, humFlicker, scaleColor } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

interface Scars {
  positions: readonly number[];
  hot: RGB;
  ember: RGB;
  width: number;
  coolMs: number;
}

// The saber can't tell where it was hit, so each spot takes a turn.
const CLASH_SCARS: Scars = {
  positions: [0.6, 0.35, 0.8, 0.5, 0.7], hot: { r: 255, g: 230, b: 140 }, ember: { r: 255, g: 70, b: 0 }, width: 0.128, coolMs: 7000,
};
const BLAST_SCARS: Scars = {
  positions: [0.42, 0.75, 0.55], hot: { r: 160, g: 255, b: 255 }, ember: { r: 0, g: 220, b: 120 }, width: 0.092, coolMs: 4000,
};

class Burns {
  private readonly ages: number[];
  private hits = 0;

  constructor(private readonly scars: Scars) {
    this.ages = scars.positions.map(() => Infinity);
  }

  step(seconds: number, hit: boolean): void {
    for (let i = 0; i < this.ages.length; i++) this.ages[i] += seconds * 1000;
    if (hit) this.ages[++this.hits % this.ages.length] = 0;
  }

  paint(color: RGB, position: number): RGB {
    const { positions, hot, ember, width, coolMs } = this.scars;
    return this.ages.reduce((under, age, i) => {
      if (age > 500 + coolMs) return under;
      const glow = bump(position, positions[i], width + 0.037);
      if (age > 500) return blend(under, ember, glow * (1 - (age - 500) / coolMs));
      const cooled = age / 500;
      return blend(under, blend(hot, ember, cooled),
        glow * cooled + bump(position, positions[i], width) * (1 - cooled));
    }, color);
  }
}

/** Hits leave burns that take seven seconds to cool. */
export class BattleScarsStyle extends FrameStyle {
  readonly id = 'battleScars';
  readonly name = 'Battle Scars';
  readonly description = 'Every clash leaves a glowing burn that slowly cools. Blasts leave green ones.';

  private readonly clashes = new Burns(CLASH_SCARS);
  private readonly blasts = new Burns(BLAST_SCARS);
  private flicker = 0;

  protected step(seconds: number, context: StyleContext): void {
    this.clashes.step(seconds, this.clashed);
    this.blasts.step(seconds, this.blasted);
    this.flicker = 0.45 * humFlicker(context);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const blade = scaleColor(context.config.baseColor, 1 - this.flicker);
    return this.blasts.paint(this.clashes.paint(blade, position), position);
  }
}
